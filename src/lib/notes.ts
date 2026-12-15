import { db, getSettings, itemLang, type Note, type NoteCategory, type Word } from '../db'
import { hasArabic, normalizeArabic, normalizeLatin } from './arabic'
import { candidateToWord } from './importer'

export const CATEGORY_COLOR: Record<NoteCategory, string> = {
  Grammar: 'var(--color-grape)',
  Pronunciation: 'var(--color-sky)',
  Vocabulary: 'var(--color-brand)',
  Phrases: 'var(--color-flame)',
  Other: 'var(--app-muted)',
}

export const CATEGORY_EMOJI: Record<NoteCategory, string> = {
  Grammar: '🧩',
  Pronunciation: '🗣️',
  Vocabulary: '📖',
  Phrases: '💬',
  Other: '📝',
}

export async function saveNote(note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'> & { id?: number }): Promise<number> {
  const now = Date.now()
  if (note.id) {
    await db.notes.update(note.id, { ...note, updatedAt: now })
    return note.id
  }
  const lang = note.lang ?? (await getSettings()).language
  return (await db.notes.add({ ...note, lang, createdAt: now, updatedAt: now })) as number
}

export async function deleteNote(id: number) {
  await db.transaction('rw', db.notes, db.words, db.reviews, async () => {
    const cards = await db.words.filter((w) => w.noteId === id).toArray()
    for (const c of cards) await db.reviews.where('wordId').equals(c.id!).delete()
    await db.words.bulkDelete(cards.map((c) => c.id!))
    await db.notes.delete(id)
  })
}

export function noteCards(noteId: number): Promise<Word[]> {
  return db.words.filter((w) => w.noteId === noteId).toArray()
}

/** Make a review flashcard from a note. Front = question, back = answer. */
export async function addNoteCard(note: Note, front: string, back: string) {
  const base = candidateToWord(
    {
      arabic: back.trim(),
      english: front.trim(),
      transliteration: '',
      type: 'note',
      gender: '',
      plural: '',
      root: '',
      exampleAr: '',
      exampleEn: '',
      unit: 'Notes',
      tags: [note.category.toLowerCase()],
    },
    Date.now(),
    itemLang(note),
  )
  await db.words.add({ ...base, key: `note-${note.id}-${Date.now()}`, noteId: note.id })
}

export async function updateNoteCard(id: number, front: string, back: string) {
  await db.words.update(id, { english: front.trim(), arabic: back.trim() })
}

export async function deleteNoteCard(id: number) {
  await db.transaction('rw', db.words, db.reviews, async () => {
    await db.reviews.where('wordId').equals(id).delete()
    await db.words.delete(id)
  })
}

/** Plain-text preview without formatting symbols. */
export function preview(body: string, max = 140): string {
  const t = body
    .replace(/\*\*/g, '')
    .replace(/^\s*([-*•]|\d+[.)]|#{1,3})\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  return t.length > max ? `${t.slice(0, max)}…` : t
}

export function matchesSearch(n: Note, query: string): boolean {
  const q = query.trim()
  if (!q) return true
  const hay = `${n.title}\n${n.body}`
  if (hasArabic(q)) return normalizeArabic(hay).includes(normalizeArabic(q))
  return normalizeLatin(hay).includes(normalizeLatin(q))
}

export function sortNotes(list: Note[]): Note[] {
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
}
