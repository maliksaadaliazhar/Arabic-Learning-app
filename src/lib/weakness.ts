// Which words do you find hardest? Used to pick practice words and to flag "tricky" words.
import { db, getSettings, isNoteCard, itemLang, type SrsState, type Word } from '../db'
import type { Language } from './language'
import { State } from './srs'

const DAY = 24 * 60 * 60 * 1000
const EASY_COOLDOWN_MS = 7 * DAY

export interface RecentReviewInfo {
  /** Ratings per word, newest first (1 Again, 2 Hard, 3 Good, 4 Easy). */
  ratings: number[]
  /** Timestamp of the most recent review (daily or practice). */
  lastReviewTs?: number
}

/** Recent ratings and latest review timestamp per word, from daily reviews AND practice. */
export async function loadRecentReviewInfo(days = 60): Promise<Map<number, RecentReviewInfo>> {
  const since = Date.now() - days * DAY
  const logs = await db.reviews.where('ts').above(since).toArray()
  logs.sort((a, b) => b.ts - a.ts)
  const map = new Map<number, RecentReviewInfo>()
  for (const l of logs) {
    let info = map.get(l.wordId)
    if (!info) {
      info = { ratings: [], lastReviewTs: l.ts }
      map.set(l.wordId, info)
    }
    if (info.ratings.length < 8) info.ratings.push(l.rating)
  }
  return map
}

/** Ratings per word, newest first (1 Again, 2 Hard, 3 Good, 4 Easy), from daily reviews AND practice. */
export async function loadRecentRatings(days = 60): Promise<Map<number, number[]>> {
  const info = await loadRecentReviewInfo(days)
  const map = new Map<number, number[]>()
  for (const [wordId, v] of info) map.set(wordId, v.ratings)
  return map
}

/** Chance you still remember the word right now (FSRS forgetting curve), 0–1. */
export function retrievability(s: SrsState, now = Date.now(), lastReviewOverride?: number): number {
  const lastReview = lastReviewOverride ? Math.max(s.last_review ?? 0, lastReviewOverride) : s.last_review
  if (s.state === State.New || !lastReview || s.stability <= 0) return 0
  const t = Math.max(0, (now - lastReview) / DAY)
  return Math.pow(1 + (19 / 81) * (t / s.stability), -0.5)
}

/**
 * Higher = harder for you. Combines your recent button presses (Again/Hard boost,
 * Easy penalizes with a 7-day cooldown), FSRS difficulty, times forgotten, and how
 * likely you are to have forgotten it by now. Never-studied words return -1.
 */
export function weakness(w: Word, ratings: number[] = [], now = Date.now(), lastReviewTs?: number): number {
  if (w.srs.state === State.New) return -1
  let recent = 0
  ratings.slice(0, 5).forEach((r, i) => {
    const weight = 1 / (i + 1)
    if (r === 1) recent += 1.8 * weight
    else if (r === 2) recent += 1.1 * weight
    else if (r === 4) recent -= 1.3 * weight
  })
  const difficulty = Math.max(0, Math.min(1, (w.srs.difficulty - 1) / 9))
  // If recently rated Good/Easy in practice, use that timestamp so forgetting doesn't stay inflated.
  const effectiveLastReview = ratings[0] >= 3 ? lastReviewTs : undefined
  const forgetting = 1 - retrievability(w.srs, now, effectiveLastReview)
  const lastTs = lastReviewTs ?? w.srs.last_review ?? 0
  const easyCooldown =
    ratings[0] === 4 && now - lastTs < EASY_COOLDOWN_MS ? 4 * (1 - (now - lastTs) / EASY_COOLDOWN_MS) : 0
  return recent * 1.8 + difficulty * 2.5 + forgetting * 1.8 + Math.min(w.srs.lapses, 5) * 0.35 - easyCooldown
}

/** Practice difficulty tier for weighted random selection. */
export type PracticeTier = 'unstudied' | 'easy' | 'medium' | 'hard' | 'veryHard'

export const TIER_WEIGHTS: Record<PracticeTier, number> = {
  veryHard: 0.3,
  unstudied: 0.8,
  hard: 0.2,
  medium: 0.09,
  easy: 0.01,
}

/** Assign a difficulty tier for weighted random practice selection. */
export function practiceTier(w: Word, ratings: number[] = [], now = Date.now(), lastReviewTs?: number): PracticeTier {
  if (w.srs.state === State.New) return 'unstudied'
  const score = weakness(w, ratings, now, lastReviewTs)
  if (ratings[0] === 4 && score < 1.0) return 'easy'
  if (ratings[0] === 1 || score >= 4.2) return 'veryHard'
  if (ratings[0] === 2 || score >= 2.4) return 'hard'
  if (score < 0.3) return 'easy'
  return 'medium'
}

/** A word you've recently struggled with. */
export function isTricky(w: Word, ratings: number[] = []): boolean {
  if (w.srs.state === State.New) return false
  const last = ratings[0]
  if (last === 1 || last === 2) return true // your latest answer was Again/Hard (or a wrong MCQ)
  const struggles = ratings.slice(0, 5).filter((r) => r <= 2).length
  return struggles >= 2 || w.srs.lapses >= 2
}

export async function getTrickyWords(lang?: Language): Promise<Word[]> {
  const [activeLang, words, ratings] = await Promise.all([
    lang ? Promise.resolve(lang) : getSettings().then((s) => s.language),
    db.words.toArray(),
    loadRecentRatings(),
  ])
  return words
    .filter((w) => !isNoteCard(w) && itemLang(w) === activeLang && isTricky(w, ratings.get(w.id!)))
    .sort((a, b) => weakness(b, ratings.get(b.id!)) - weakness(a, ratings.get(a.id!)))
}
