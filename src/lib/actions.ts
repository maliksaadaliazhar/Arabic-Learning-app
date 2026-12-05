import { db, getSettings, type Word } from '../db'
import { dayKey, endOfToday } from './dates'
import { grade, isDue, isLearning, LEARN_AHEAD_MS, State, XP_FOR, type Grade } from './srs'
import { isTricky, loadRecentRatings, weakness } from './weakness'
import { computeStreak, emptyDay, FREEZE_EVERY, getStreakMeta, loadDaysMap, MAX_FREEZES } from './streak'

export interface ReviewOutcome {
  word: Word
  xp: number
  justMetGoal: boolean
  earnedFreeze: boolean
  streak: number
}

export async function recordReview(opts: {
  word: Word
  rating: Grade
  mode: 'flip' | 'mcq'
  practice: boolean
}): Promise<ReviewOutcome> {
  const { rating, mode, practice } = opts
  let word = opts.word
  const now = new Date()
  const day = dayKey(now)
  const xp = XP_FOR[rating] ?? 5
  const settings = await getSettings()

  let justMetGoal = false
  let earnedFreeze = false
  let streak = 0

  await db.transaction('rw', [db.words, db.reviews, db.days, db.meta], async () => {
    const wasNew = word.srs.state === State.New
    if (!practice) {
      const srs = grade(word.srs, rating, now)
      word = { ...word, srs, due: srs.due }
      await db.words.update(word.id!, { srs, due: srs.due })
    }
    await db.reviews.add({ wordId: word.id!, ts: now.getTime(), day, rating, mode, practice, wasNew, xp })

    const rec = (await db.days.get(day)) ?? emptyDay(day)
    rec.reviews += 1
    rec.xp += xp
    if (!rec.goalMet && rec.reviews >= settings.dailyGoal) {
      rec.goalMet = true
      rec.frozen = false
      justMetGoal = true
    }
    await db.days.put(rec)

    if (justMetGoal) {
      const days = await loadDaysMap()
      streak = computeStreak(days, day)
      const meta = await getStreakMeta()
      meta.bestStreak = Math.max(meta.bestStreak, streak)
      if (streak > 0 && streak % FREEZE_EVERY === 0 && meta.lastFreezeAward !== day && meta.freezes < MAX_FREEZES) {
        meta.freezes++
        meta.lastFreezeAward = day
        earnedFreeze = true
      }
      await db.meta.put(meta)
    }
  })

  return { word, xp, justMetGoal, earnedFreeze, streak }
}

/** Should this card come back again in the current session? */
export function comesBackSoon(w: Word) {
  return isLearning(w.srs) && w.srs.due - Date.now() <= LEARN_AHEAD_MS
}

export interface DueSummary {
  reviews: Word[]
  newCards: Word[]
  newAllowance: number
}

export async function getDue(): Promise<DueSummary> {
  const now = Date.now()
  const settings = await getSettings()
  const limit = Math.max(endOfToday(), now + LEARN_AHEAD_MS)
  const candidates = await db.words.where('due').belowOrEqual(limit).toArray()
  const reviews = candidates
    .filter((w) => isDue(w, now))
    .sort((a, b) => Number(isLearning(b.srs)) - Number(isLearning(a.srs)) || a.due - b.due)

  const today = dayKey()
  const introducedToday = await db.reviews
    .where('day')
    .equals(today)
    .filter((r) => r.wasNew && !r.practice)
    .count()
  const newAllowance = Math.max(0, settings.newPerDay - introducedToday)
  const newCards =
    newAllowance > 0
      ? (await db.words.filter((w) => w.srs.state === State.New).sortBy('createdAt'))
          // Cards made from notes jump the queue: you made them on purpose.
          .sort((a, b) => Number(b.noteId != null) - Number(a.noteId != null))
          .slice(0, newAllowance)
      : []
  return { reviews, newCards, newAllowance }
}

/** Reviews first, with new cards sprinkled in every few cards. */
export function buildQueue(due: DueSummary): Word[] {
  const reviews = [...due.reviews]
  const fresh = [...due.newCards]
  const out: Word[] = []
  while (reviews.length || fresh.length) {
    for (let i = 0; i < 3 && reviews.length; i++) out.push(reviews.shift()!)
    if (fresh.length) out.push(fresh.shift()!)
  }
  return out
}

/**
 * Extra practice (doesn't change the schedule). Picks the words you find hardest:
 * recent Again/Hard presses, high difficulty, often forgotten, or probably forgotten by now.
 * A little randomness keeps sessions varied. Never-studied words only fill empty slots.
 * focus='tricky' → only words you've recently struggled with.
 */
export async function getPracticeQueue(opts: { unit?: string; focus?: 'tricky'; size?: number } = {}): Promise<Word[]> {
  const { unit, focus, size = 15 } = opts
  const [words, ratings] = await Promise.all([
    unit ? db.words.where('unit').equals(unit).toArray() : db.words.toArray(),
    loadRecentRatings(),
  ])
  const now = Date.now()
  const studied = words
    .filter((w) => w.srs.state !== State.New && (focus !== 'tricky' || isTricky(w, ratings.get(w.id!))))
    .map((w) => ({ w, score: weakness(w, ratings.get(w.id!), now) + Math.random() * 0.6 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, size)
    .map((s) => s.w)
  if (focus === 'tricky' || studied.length >= size) return shuffle(studied)
  const fresh = words.filter((w) => w.srs.state === State.New).sort((a, b) => a.createdAt - b.createdAt)
  return shuffle([...studied, ...fresh.slice(0, size - studied.length)])
}

function shuffle<T>(a: T[]): T[] {
  const out = [...a]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
