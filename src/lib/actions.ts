import { db, getSettings, itemLang, type ReviewMode, type Word } from '../db'
import { dayKey, endOfToday } from './dates'
import { grade, gradePractice, isDue, isLearning, LEARN_AHEAD_MS, State, XP_FOR, type Grade } from './srs'
import { isTricky, loadRecentReviewInfo, practiceTier, TIER_WEIGHTS } from './weakness'
import { computeStreak, emptyDay, FREEZE_EVERY, getStreakMeta, loadDaysMap, MAX_FREEZES } from './streak'

export interface ReviewOutcome {
  word: Word
  xp: number
  justMetGoal: boolean
  earnedFreeze: boolean
  streak: number
  /** Puts the card, streak and daily count back to how they were (only valid for the latest review). */
  undo: () => Promise<void>
}

export async function recordReview(opts: {
  word: Word
  rating: Grade
  mode: ReviewMode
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
  let undo = async () => {}

  await db.transaction('rw', [db.words, db.reviews, db.days, db.meta], async () => {
    const before = {
      word: await db.words.get(word.id!),
      day: await db.days.get(day),
      streak: await db.meta.get('streak'),
    }
    const wasNew = word.srs.state === State.New
    const srs = practice ? gradePractice(word.srs, rating, now) : grade(word.srs, rating, now)
    word = { ...word, srs, due: srs.due }
    await db.words.update(word.id!, { srs, due: srs.due })
    const reviewId = await db.reviews.add({ wordId: word.id!, ts: now.getTime(), day, rating, mode, practice, wasNew, xp })
    undo = () =>
      db.transaction('rw', [db.words, db.reviews, db.days, db.meta], async () => {
        if (before.word) await db.words.update(word.id!, { srs: before.word.srs, due: before.word.due })
        await db.reviews.delete(reviewId)
        await (before.day ? db.days.put(before.day) : db.days.delete(day))
        await (before.streak ? db.meta.put(before.streak) : db.meta.delete('streak'))
      })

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

  return { word, xp, justMetGoal, earnedFreeze, streak, undo }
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
    .filter((w) => itemLang(w) === settings.language && isDue(w, now))
    .sort((a, b) => Number(isLearning(b.srs)) - Number(isLearning(a.srs)) || a.due - b.due)

  const today = dayKey()
  const newToday = await db.reviews
    .where('day')
    .equals(today)
    .filter((r) => r.wasNew && !r.practice)
    .toArray()
  // Each language has its own daily allowance.
  const newTodayWords = await db.words.bulkGet(newToday.map((r) => r.wordId))
  const introducedToday = newTodayWords.filter((w) => w && itemLang(w) === settings.language).length
  const newAllowance = Math.max(0, settings.newPerDay - introducedToday)
  const newCards =
    newAllowance > 0
      ? (await db.words.filter((w) => itemLang(w) === settings.language && w.srs.state === State.New).sortBy('createdAt'))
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
 * Extra practice (see gradePractice for how it affects the schedule). Assigns every word a difficulty tier (1–4)
 * and picks words via weighted random sampling (Very Hard 0.4, Hard 0.3, Medium/New 0.2, Easy 0.1).
 * focus='tricky' → only words you've recently struggled with.
 */
export async function getPracticeQueue(opts: { unit?: string; focus?: 'tricky'; size?: number } = {}): Promise<Word[]> {
  const { unit, focus, size = 15 } = opts
  const [settings, rawWords, reviewInfo] = await Promise.all([
    getSettings(),
    unit ? db.words.where('unit').equals(unit).toArray() : db.words.toArray(),
    loadRecentReviewInfo(),
  ])
  const words = rawWords.filter((w) => itemLang(w) === settings.language)
  const now = Date.now()
  const candidates =
    focus === 'tricky'
      ? words.filter((w) => w.srs.state !== State.New && isTricky(w, reviewInfo.get(w.id!)?.ratings))
      : words

  const weighted = candidates.map((w) => {
    const info = reviewInfo.get(w.id!)
    const tier = practiceTier(w, info?.ratings, now, info?.lastReviewTs)
    return { item: w, weight: TIER_WEIGHTS[tier] }
  })

  return weightedSample(weighted, size)
}

function weightedSample<T>(entries: { item: T; weight: number }[], count: number): T[] {
  const pool = [...entries]
  const picked: T[] = []
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((sum, e) => sum + e.weight, 0)
    let r = Math.random() * total
    let idx = pool.length - 1
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].weight
      if (r <= 0) {
        idx = i
        break
      }
    }
    picked.push(pool[idx].item)
    pool.splice(idx, 1)
  }
  return picked
}
