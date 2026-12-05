import { db, type DayRecord, type StreakMeta } from '../db'
import { addDays, dayKey } from './dates'

export const MAX_FREEZES = 2
export const FREEZE_EVERY = 7

export async function getStreakMeta(): Promise<StreakMeta> {
  const m = (await db.meta.get('streak')) as StreakMeta | undefined
  return (
    m ?? {
      id: 'streak',
      freezes: 0,
      checkedThrough: addDays(dayKey(), -1),
      lastFreezeAward: '',
      bestStreak: 0,
    }
  )
}

export function emptyDay(day: string): DayRecord {
  return { day, reviews: 0, xp: 0, goalMet: false, frozen: false }
}

/** Days count when the goal was met; frozen days keep the chain alive without adding to it. */
export function computeStreak(days: Map<string, DayRecord>, today = dayKey()): number {
  let d = days.get(today)?.goalMet ? today : addDays(today, -1)
  let count = 0
  for (;;) {
    const rec = days.get(d)
    if (!rec || !(rec.goalMet || rec.frozen)) break
    if (rec.goalMet) count++
    d = addDays(d, -1)
  }
  return count
}

export async function loadDaysMap(): Promise<Map<string, DayRecord>> {
  const all = await db.days.toArray()
  return new Map(all.map((d) => [d.day, d]))
}

/**
 * Walk over days that have ended since the last check. A missed day uses up a streak
 * freeze (if one is available and there is a streak worth protecting).
 */
export async function reconcileStreak(today = dayKey()): Promise<{ usedFreezes: number }> {
  let usedFreezes = 0
  await db.transaction('rw', db.days, db.meta, async () => {
    const meta = await getStreakMeta()
    const yesterday = addDays(today, -1)
    let d = addDays(meta.checkedThrough, 1)
    // Don't walk years of history if the app was untouched for a long time.
    if (d < addDays(today, -400)) d = addDays(today, -400)
    while (d <= yesterday) {
      const rec = await db.days.get(d)
      if (!rec?.goalMet && !rec?.frozen) {
        const prev = await db.days.get(addDays(d, -1))
        const chainAlive = !!prev && (prev.goalMet || prev.frozen)
        if (chainAlive && meta.freezes > 0) {
          meta.freezes--
          usedFreezes++
          await db.days.put({ ...(rec ?? emptyDay(d)), frozen: true })
        }
      }
      d = addDays(d, 1)
    }
    if (yesterday > meta.checkedThrough) meta.checkedThrough = yesterday
    await db.meta.put(meta)
  })
  return { usedFreezes }
}
