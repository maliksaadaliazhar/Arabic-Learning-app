// Which words do you find hardest? Used to pick practice words and to flag "tricky" words.
import { db, isNoteCard, type SrsState, type Word } from '../db'
import { State } from './srs'

const DAY = 24 * 60 * 60 * 1000

/** Ratings per word, newest first (1 Again, 2 Hard, 3 Good, 4 Easy), from daily reviews AND practice. */
export async function loadRecentRatings(days = 60): Promise<Map<number, number[]>> {
  const since = Date.now() - days * DAY
  const logs = await db.reviews.where('ts').above(since).toArray()
  logs.sort((a, b) => b.ts - a.ts)
  const map = new Map<number, number[]>()
  for (const l of logs) {
    const arr = map.get(l.wordId) ?? []
    if (arr.length < 8) arr.push(l.rating)
    map.set(l.wordId, arr)
  }
  return map
}

/** Chance you still remember the word right now (FSRS forgetting curve), 0–1. */
export function retrievability(s: SrsState, now = Date.now()): number {
  if (s.state === State.New || !s.last_review || s.stability <= 0) return 0
  const t = Math.max(0, (now - s.last_review) / DAY)
  return Math.pow(1 + (19 / 81) * (t / s.stability), -0.5)
}

/**
 * Higher = harder for you. Combines your recent button presses (Again/Hard count most,
 * newest presses weigh more), FSRS difficulty, times forgotten, and how likely you are
 * to have forgotten it by now. Never-studied words return -1.
 */
export function weakness(w: Word, ratings: number[] = [], now = Date.now()): number {
  if (w.srs.state === State.New) return -1
  let recent = 0
  ratings.slice(0, 5).forEach((r, i) => {
    const weight = 1 / (i + 1)
    if (r === 1) recent += 1.6 * weight
    else if (r === 2) recent += 1.0 * weight
    else if (r === 4) recent -= 0.4 * weight
  })
  const difficulty = Math.max(0, Math.min(1, (w.srs.difficulty - 1) / 9))
  const forgetting = 1 - retrievability(w.srs, now)
  return recent * 1.5 + difficulty * 1.5 + forgetting * 2 + Math.min(w.srs.lapses, 5) * 0.3
}

/** A word you've recently struggled with. */
export function isTricky(w: Word, ratings: number[] = []): boolean {
  if (w.srs.state === State.New) return false
  const last = ratings[0]
  if (last === 1 || last === 2) return true // your latest answer was Again/Hard (or a wrong MCQ)
  const struggles = ratings.slice(0, 5).filter((r) => r <= 2).length
  return struggles >= 2 || w.srs.lapses >= 2
}

export async function getTrickyWords(): Promise<Word[]> {
  const [words, ratings] = await Promise.all([db.words.toArray(), loadRecentRatings()])
  return words
    .filter((w) => !isNoteCard(w) && isTricky(w, ratings.get(w.id!)))
    .sort((a, b) => weakness(b, ratings.get(b.id!)) - weakness(a, ratings.get(a.id!)))
}
