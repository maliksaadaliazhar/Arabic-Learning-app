// Checks typed answers. Accepts Arabic script or a simple Latin spelling, so no Arabic keyboard is needed.
import { hasArabic, normalizeArabic, normalizeLatin } from './arabic'
import type { Word } from '../db'

export type AnswerResult = 'correct' | 'close' | 'wrong'

/** Ignores harakat, punctuation, and letters that Urdu/Persian keyboards type differently. */
export function normalizeTyped(s: string): string {
  return normalizeArabic(s)
    .replace(/[یے]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ۃ/g, 'ة')
    .replace(/[ہھ]/g, 'ه')
    .replace(/ة/g, 'ه') // ة and ه are often swapped when typing
    .replace(/[^\p{L}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "kitaab", "kitab" and "Kitāb" all match; so do chat spellings such as "na3am". */
export function normalizeTranslit(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/5/g, 'kh')
    .replace(/7/g, 'h')
    .replace(/[^a-z]/g, '')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/(.)\1+/g, '$1')
}

/** Are the two strings one typo apart (one letter added, missing, changed, or two swapped)? */
function oneTypoApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const restA = a.slice(i)
  const restB = b.slice(i)
  if (a.length !== b.length) return a.length > b.length ? restA.slice(1) === restB : restB.slice(1) === restA
  if (restA.slice(1) === restB.slice(1)) return true
  return restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2)
}

function compare(typed: string, expected: string): AnswerResult {
  if (!typed || !expected) return 'wrong'
  if (typed === expected) return 'correct'
  // In a very short word, one letter makes a different word.
  return expected.length >= 4 && oneTypoApart(typed, expected) ? 'close' : 'wrong'
}

/** Checks an answer for `word`. Any word in `pool` with the same English meaning is also accepted. */
export function checkAnswer(input: string, word: Word, pool: Word[] = []): AnswerResult {
  const meaning = normalizeLatin(word.english)
  const accepted = [word, ...pool.filter((w) => w.id !== word.id && normalizeLatin(w.english) === meaning)]
  const script = hasArabic(input)
  const typed = script ? normalizeTyped(input) : normalizeTranslit(input)
  const results = accepted.map((w) => compare(typed, script ? normalizeTyped(w.arabic) : normalizeTranslit(w.transliteration)))
  return results.includes('correct') ? 'correct' : results.includes('close') ? 'close' : 'wrong'
}
