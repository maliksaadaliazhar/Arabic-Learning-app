import { db, getSettings, itemLang, type Word } from '../db'
import { hasArabic, normalizeArabic, normalizeLatin } from './arabic'
import type { Language } from './language'
import { newSrs } from './srs'

export function buildAiPrompt(unit: string, words: string, lang: Language = 'ar'): string {
  if (lang === 'ps') {
    return `I'm learning Pashto and I'm making flashcards.
For every Pashto or English word/phrase in my list below, give me flashcard data.

Reply with ONLY valid JSON — no explanation, no markdown, no code fences — in exactly this format:

{
  "unit": "${unit.trim() || 'Unit name'}",
  "words": [
    {
      "pashto": "the Pashto word in standard Pashto script",
      "transliteration": "simple Latin spelling, e.g. kitaab",
      "english": "short English meaning (1–4 words)",
      "type": "noun | verb | adjective | adverb | phrase | other",
      "gender": "m or f for nouns/adjectives, otherwise empty",
      "plural": "plural in Pashto script for nouns, otherwise empty",
      "example_ps": "one short, simple example sentence in Pashto",
      "example_en": "English translation of the example",
      "tags": ["1–3 short English topic tags"]
    }
  ]
}

Rules:
- If I give an English word, translate it to Pashto.
- Keep each phrase as a single entry.
- Use exactly these keys. Use "" for anything that doesn't apply.

My words:
${words.trim() || '(paste your words here, one per line)'}`
  }

  return `I'm learning Modern Standard Arabic (with Duolingo) and I'm making flashcards.
For every Arabic or English word/phrase in my list below, give me flashcard data.

Reply with ONLY valid JSON — no explanation, no markdown, no code fences — in exactly this format:

{
  "unit": "${unit.trim() || 'Unit name'}",
  "words": [
    {
      "arabic": "the Arabic word WITH full harakat (vowel marks)",
      "transliteration": "simple Latin spelling, e.g. kitaab",
      "english": "short English meaning (1–4 words)",
      "type": "noun | verb | adjective | adverb | phrase | other",
      "gender": "m or f for nouns/adjectives, otherwise empty",
      "plural": "plural with harakat for nouns, otherwise empty",
      "root": "3-letter root separated by spaces, e.g. ك ت ب (empty for phrases)",
      "example_ar": "one short, simple example sentence with harakat",
      "example_en": "English translation of the example",
      "tags": ["1–3 short English topic tags"]
    }
  ]
}

Rules:
- If I give an English word, translate it to Arabic.
- Keep each phrase as a single entry.
- Use exactly these keys. Use "" for anything that doesn't apply.

My words:
${words.trim() || '(paste your words here, one per line)'}`
}

export interface ImportCandidate {
  arabic: string
  transliteration: string
  english: string
  type: string
  gender: string
  plural: string
  root: string
  exampleAr: string
  exampleEn: string
  unit: string
  tags: string[]
}

export interface ParsedRow {
  data: ImportCandidate
  duplicateOf?: number
  include: boolean
}

export interface ParseResult {
  rows: ParsedRow[]
  errors: string[]
}

function str(v: unknown): string {
  if (v == null) return ''
  if (Array.isArray(v)) return v.map(str).filter(Boolean).join(', ')
  return String(v).trim()
}

function pick(o: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) if (o[k] != null && str(o[k])) return str(o[k])
  return ''
}

/** Extract the JSON value from text that may include code fences or chatter around it. */
function extractJson(text: string): unknown {
  let t = text.trim().replace(/^﻿/, '')
  t = t.replace(/```(?:json)?/gi, '').trim()
  try {
    return JSON.parse(t)
  } catch {
    const starts = [t.indexOf('{'), t.indexOf('[')].filter((i) => i >= 0)
    if (!starts.length) throw new Error('No JSON found. Make sure you copied the AI’s whole reply.')
    const start = Math.min(...starts)
    const end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'))
    const slice = t.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1') // drop trailing commas
    try {
      return JSON.parse(slice)
    } catch (e) {
      throw new Error(`The JSON couldn't be read: ${(e as Error).message}`)
    }
  }
}

export async function parseImport(text: string, fallbackUnit = '', lang?: Language): Promise<ParseResult> {
  const activeLang = lang ?? (await getSettings()).language
  const errors: string[] = []
  const json = extractJson(text)

  // Accept { unit, words: [...] }, [{...}], or [{ unit, words }, ...]
  const groups: { unit: string; words: unknown[] }[] = []
  const addGroup = (g: unknown) => {
    if (Array.isArray(g)) groups.push({ unit: fallbackUnit, words: g })
    else if (g && typeof g === 'object') {
      const o = g as Record<string, unknown>
      const list = o.words ?? o.vocabulary ?? o.items ?? o.cards
      if (Array.isArray(list)) groups.push({ unit: str(o.unit ?? o.lesson ?? fallbackUnit), words: list })
      else if (o.arabic || o.pashto) groups.push({ unit: fallbackUnit, words: [o] })
    }
  }
  if (Array.isArray(json) && json.every((x) => x && typeof x === 'object' && 'words' in (x as object))) {
    json.forEach(addGroup)
  } else addGroup(json)

  if (!groups.length) throw new Error('Couldn’t find a "words" list in the JSON.')

  const existing = (await db.words.toArray()).filter((w) => itemLang(w) === activeLang)
  const byArabic = new Map(existing.map((w) => [w.arabic.trim(), w.id!]))
  const byKeyMeaning = new Map(existing.map((w) => [`${w.key}|${normalizeLatin(w.english)}`, w.id!]))
  const seen = new Set<string>()

  const rows: ParsedRow[] = []
  groups.forEach((g) =>
    g.words.forEach((raw, i) => {
      if (!raw || typeof raw !== 'object') {
        errors.push(`Item ${i + 1} isn’t an object — skipped.`)
        return
      }
      const o = raw as Record<string, unknown>
      const data: ImportCandidate = {
        arabic: pick(o, 'arabic', 'pashto', 'ar', 'ps', 'word'),
        transliteration: pick(o, 'transliteration', 'translit', 'pronunciation'),
        english: pick(o, 'english', 'en', 'meaning', 'translation'),
        type: pick(o, 'type', 'pos', 'part_of_speech').toLowerCase(),
        gender: pick(o, 'gender').toLowerCase().slice(0, 1),
        plural: pick(o, 'plural'),
        root: pick(o, 'root'),
        exampleAr: pick(o, 'example_ar', 'example_ps', 'exampleAr', 'examplePs', 'example_arabic', 'example_pashto'),
        exampleEn: pick(o, 'example_en', 'exampleEn', 'example_english'),
        unit: pick(o, 'unit') || g.unit || fallbackUnit,
        tags: (Array.isArray(o.tags) ? o.tags.map(str) : str(o.tags).split(','))
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 5),
      }
      if (!data.arabic || !data.english) {
        const missingField = !data.arabic ? (activeLang === 'ps' ? 'pashto' : 'arabic') : 'english'
        errors.push(`“${data.arabic || data.english || `item ${i + 1}`}” is missing ${missingField} — skipped.`)
        return
      }
      if (!hasArabic(data.arabic)) {
        errors.push(`“${data.arabic}” has no ${activeLang === 'ps' ? 'Pashto' : 'Arabic'} letters — skipped.`)
        return
      }
      const key = normalizeArabic(data.arabic)
      const sig = `${key}|${normalizeLatin(data.english)}`
      const duplicateOf = byArabic.get(data.arabic.trim()) ?? byKeyMeaning.get(sig)
      const dupInFile = seen.has(sig)
      seen.add(sig)
      if (dupInFile) return
      rows.push({ data, duplicateOf, include: duplicateOf === undefined })
    }),
  )
  return { rows, errors }
}

export function candidateToWord(c: ImportCandidate, now = Date.now(), lang: Language = 'ar'): Word {
  const srs = newSrs(new Date(now))
  return {
    ...c,
    key: normalizeArabic(c.arabic),
    notes: '',
    createdAt: now,
    srs,
    due: srs.due,
    lang,
  }
}

/** Adds new words; for duplicates, fills in details but keeps learning progress. */
export async function commitImport(rows: ParsedRow[], lang?: Language): Promise<{ added: number; updated: number }> {
  const activeLang = lang ?? (await getSettings()).language
  let added = 0
  let updated = 0
  const base = Date.now()
  await db.transaction('rw', db.words, async () => {
    for (const [i, r] of rows.entries()) {
      if (!r.include) continue
      if (r.duplicateOf !== undefined) {
        // Keep the user's existing spelling, and never replace a saved detail with a blank one.
        const details = Object.entries(r.data).filter(([field, value]) => field !== 'arabic' && value.length > 0)
        await db.words.update(r.duplicateOf, Object.fromEntries(details))
        updated++
      } else {
        await db.words.add(candidateToWord(r.data, base + i, activeLang)) // +i keeps the import order
        added++
      }
    }
  })
  return { added, updated }
}

async function loadStarterPack(lang: Language) {
  if (lang === 'ps') {
    const { PASHTO_STARTER_PACK } = await import('../data/starter-ps')
    return PASHTO_STARTER_PACK
  }
  const { STARTER_PACK } = await import('../data/starter')
  return STARTER_PACK
}

/** A ready-made set of words, in the shape the importer reads. */
type Pack = { unit: string; words: { arabic: string; english: string }[] }

/** Adds a pack's words, skipping any that are already present. */
export async function addPack(pack: Pack, lang: Language): Promise<{ added: number; updated: number }> {
  const { rows } = await parseImport(JSON.stringify(pack), '', lang)
  return commitImport(rows, lang) // duplicates come back with include=false, so they're skipped
}

/** How many of a pack's words aren't in the user's list yet (matched like duplicates). */
export async function packMissingCount(pack: Pack, lang: Language): Promise<number> {
  const words = (await db.words.toArray()).filter((w) => itemLang(w) === lang)
  const arabic = new Set(words.map((w) => w.arabic.trim()))
  const sigs = new Set(words.map((w) => `${w.key}|${normalizeLatin(w.english)}`))
  return pack.words.filter(
    (s) => !arabic.has(s.arabic) && !sigs.has(`${normalizeArabic(s.arabic)}|${normalizeLatin(s.english)}`),
  ).length
}

/** Adds the built-in Starter pack for the active language. */
export async function addStarterPack(lang?: Language): Promise<{ added: number; updated: number }> {
  const activeLang = lang ?? (await getSettings()).language
  return addPack(await loadStarterPack(activeLang), activeLang)
}

export async function starterMissingCount(lang?: Language): Promise<number> {
  const activeLang = lang ?? (await getSettings()).language
  return packMissingCount(await loadStarterPack(activeLang), activeLang)
}
