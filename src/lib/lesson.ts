// The three-word lesson in the welcome flow.
import { db, itemLang } from '../db'
import { STARTER_PACK } from '../data/starter'
import { PASHTO_STARTER_PACK } from '../data/starter-ps'
import { recordReview } from './actions'
import type { Language } from './language'
import { Rating, State } from './srs'

export interface LessonWord {
  arabic: string
  transliteration: string
  english: string
}

const LESSON_MEANINGS = ['hello', 'thank you', 'water']

export function lessonWords(lang: Language): LessonWord[] {
  const pack = lang === 'ps' ? PASHTO_STARTER_PACK : STARTER_PACK
  return LESSON_MEANINGS.flatMap((m) => pack.words.find((w) => w.english === m) ?? [])
}

/** Meet each word, and get asked about it soon after. Numbers are positions in the word list. */
export const LESSON_STEPS: { kind: 'meet' | 'quiz'; word: number }[] = [
  { kind: 'meet', word: 0 },
  { kind: 'meet', word: 1 },
  { kind: 'quiz', word: 0 },
  { kind: 'meet', word: 2 },
  { kind: 'quiz', word: 2 },
  { kind: 'quiz', word: 1 },
]

/** Counts the lesson as your first reviews, for the lesson words that are in your list and still new. */
export async function recordLesson(lang: Language, missed: Set<string>): Promise<number> {
  let recorded = 0
  for (const w of lessonWords(lang)) {
    const saved = await db.words.filter((x) => itemLang(x) === lang && x.arabic === w.arabic).first()
    if (!saved || saved.srs.state !== State.New) continue
    await recordReview({ word: saved, rating: missed.has(w.arabic) ? Rating.Again : Rating.Good, mode: 'mcq', practice: false })
    recorded++
  }
  return recorded
}
