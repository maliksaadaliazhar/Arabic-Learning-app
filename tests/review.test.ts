import { beforeEach, describe, expect, it } from 'vitest'
import { DAY, makeWord, resetDb, reviewed } from './helpers'
import { db, DEFAULT_SETTINGS, saveSettings, type Settings, type StreakMeta } from '../src/db'
import { getDue, recordReview } from '../src/lib/actions'
import { addDays, dayKey } from '../src/lib/dates'
import { addStarterPack } from '../src/lib/importer'
import { LESSON_STEPS, lessonWords, recordLesson } from '../src/lib/lesson'
import { emptyCounts, makeItem } from '../src/lib/session'
import { gradePractice, isLearned, Rating } from '../src/lib/srs'
import { computeStreak, emptyDay, getStreakMeta, reconcileStreak } from '../src/lib/streak'

beforeEach(() => resetDb())

describe('daily new words', () => {
  it('gives each language its own allowance', async () => {
    await saveSettings({ newPerDay: 3 })
    const arabic = ['ا', 'ب', 'ت', 'ث'].map((a) => makeWord({ arabic: a, english: a }))
    const pashto = ['پ', 'ټ', 'څ', 'ډ'].map((a) => makeWord({ arabic: a, english: a }, {}, 'ps'))
    await db.words.bulkAdd([...arabic, ...pashto])
    for (const word of arabic.slice(0, 2)) await recordReview({ word, rating: Rating.Good, mode: 'flip', practice: false })
    expect((await getDue()).newCards).toHaveLength(1)
    await saveSettings({ language: 'ps' })
    expect((await getDue()).newCards).toHaveLength(3)
  })
})

describe('undo', () => {
  const snapshot = async () => [await db.words.toArray(), await db.reviews.toArray(), await db.days.toArray(), await db.meta.toArray()]

  it('puts everything back after the first review of the day', async () => {
    const word = makeWord()
    await db.words.add(word)
    const before = await snapshot()
    const { undo } = await recordReview({ word, rating: Rating.Again, mode: 'flip', practice: false })
    expect(await snapshot()).not.toEqual(before)
    await undo()
    expect(await snapshot()).toEqual(before)
  })

  it('takes back a goal, streak and freeze that the review earned', async () => {
    await saveSettings({ dailyGoal: 2 })
    const today = dayKey()
    for (let i = 1; i <= 6; i++) await db.days.add({ ...emptyDay(addDays(today, -i)), goalMet: true })
    const word = makeWord()
    await db.words.add(word)
    const first = await recordReview({ word, rating: Rating.Good, mode: 'flip', practice: false })
    const before = await snapshot()
    const second = await recordReview({ word: first.word, rating: Rating.Good, mode: 'flip', practice: false })
    expect(second).toMatchObject({ justMetGoal: true, earnedFreeze: true, streak: 7 })
    await second.undo()
    expect(await snapshot()).toEqual(before)
  })
})

describe('first lesson', () => {
  it.each(['ar', 'ps'] as const)('has three words and quizzes each after meeting it (%s)', (lang) => {
    expect(lessonWords(lang)).toHaveLength(3)
    for (const word of [0, 1, 2]) {
      const kinds = LESSON_STEPS.filter((s) => s.word === word).map((s) => s.kind)
      expect(kinds).toEqual(['meet', 'quiz'])
    }
  })

  it('counts once, and only for words in the list', async () => {
    expect(await recordLesson('ar', new Set())).toBe(0)
    await addStarterPack('ar')
    expect(await recordLesson('ar', new Set([lessonWords('ar')[1].arabic]))).toBe(3)
    expect((await db.reviews.toArray()).map((r) => r.rating)).toEqual([Rating.Good, Rating.Again, Rating.Good])
    expect(await recordLesson('ar', new Set())).toBe(0)
  })
})

describe('practice grading', () => {
  it('reschedules a word not seen in the last 12 hours', () => {
    const word = makeWord({}, reviewed())
    expect(gradePractice(word.srs, Rating.Good).due).toBeGreaterThan(word.srs.due)
  })

  it('does not let same-day practice inflate strength', () => {
    const now = Date.now()
    const srs = makeWord({}, { ...reviewed(now), last_review: now - DAY / 24 }).srs
    const next = gradePractice(srs, Rating.Easy, new Date(now))
    expect(next.due).toBe(srs.due)
    expect(next.stability).toBeLessThanOrEqual(srs.stability)
  })
})

it('counts a word as learned only after its first learning steps', () => {
  expect([0, 1, 2, 3].map((state) => isLearned(makeWord({}, { state }).srs))).toEqual([false, false, true, true])
})

describe('streak', () => {
  const today = '2026-03-10'
  const met = (day: string) => ({ ...emptyDay(day), goalMet: true })

  it('counts met days, and frozen days only hold it together', () => {
    const days = [met(addDays(today, -1)), { ...emptyDay(addDays(today, -2)), frozen: true }, met(addDays(today, -3)), met(addDays(today, -5))]
    expect(computeStreak(new Map(days.map((d) => [d.day, d])), today)).toBe(2)
  })

  it('spends a freeze on a missed day', async () => {
    await db.days.add(met(addDays(today, -2)))
    const meta: StreakMeta = { ...(await getStreakMeta()), freezes: 1, checkedThrough: addDays(today, -2) }
    await db.meta.put(meta)
    expect(await reconcileStreak(today)).toEqual({ usedFreezes: 1 })
    expect((await db.days.get(addDays(today, -1)))?.frozen).toBe(true)
    expect((await getStreakMeta()).freezes).toBe(0)
    expect(await reconcileStreak(today)).toEqual({ usedFreezes: 0 })
  })
})

describe('exercise mix', () => {
  const pool = ['كتاب', 'بيت', 'باب', 'قلم', 'ماء'].map((arabic, i) => makeWord({ arabic, english: `word ${i}` }, reviewed()))
  const plan = (settings: Partial<Settings>, canListen = true, word = pool[0], n = 40) => {
    const counts = emptyCounts()
    const items = Array.from({ length: n }, () => makeItem(word, pool, { ...DEFAULT_SETTINGS, ...settings }, counts, canListen))
    return { counts, items }
  }

  it('balances all four types in Mixed mode', () => {
    const { counts, items } = plan({})
    expect(counts).toEqual({ flip: 10, mcq: 10, listen: 10, type: 10 })
    for (const i of items.filter((x) => x.options)) {
      expect(new Set(i.options!.map((o) => o.id)).size).toBe(4)
      expect(i.options).toContain(i.word)
    }
  })

  it('respects the toggles, a missing voice, and other review styles', () => {
    expect(plan({ typingCards: false }).counts.type).toBe(0)
    expect(plan({ listeningCards: false }).counts.listen).toBe(0)
    expect(plan({}, false).counts.listen).toBe(0)
    expect(plan({ reviewStyle: 'flip' }).counts.flip).toBe(40)
    expect(plan({ reviewStyle: 'mcq' }).counts.mcq).toBe(40)
  })

  it('shows new words as flip cards and never asks you to type one still being learned', () => {
    expect(plan({}, true, makeWord()).counts.flip).toBe(40)
    expect(plan({}, true, { ...pool[0], srs: { ...pool[0].srs, state: 1 } }).counts.type).toBe(0)
  })
})
