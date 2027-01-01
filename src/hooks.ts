import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useLayoutEffect } from 'react'
import { NavigationType, useLocation, useNavigationType } from 'react-router'
import { db, DEFAULT_SETTINGS, isNoteCard, itemLang, type Settings, type StreakMeta } from './db'
import { dayKey } from './lib/dates'
import { computeStreak, emptyDay } from './lib/streak'
import { getDue } from './lib/actions'
import { isBackupDue } from './lib/backup'
import { isLearned } from './lib/srs'

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.meta.get('settings'), [])
  return { ...DEFAULT_SETTINGS, ...(s as Settings | undefined) }
}

export function useStreak() {
  return useLiveQuery(async () => {
    const days = await db.days.toArray()
    const map = new Map(days.map((d) => [d.day, d]))
    const today = dayKey()
    const meta = (await db.meta.get('streak')) as StreakMeta | undefined
    const streak = computeStreak(map, today)
    return {
      streak,
      today: map.get(today) ?? emptyDay(today),
      freezes: meta?.freezes ?? 0,
      bestStreak: Math.max(meta?.bestStreak ?? 0, streak),
      totalXp: days.reduce((s, d) => s + d.xp, 0),
      days: map,
    }
  }, [])
}

export function useDue() {
  const { language } = useSettings()
  return useLiveQuery(async () => {
    const d = await getDue()
    return { reviews: d.reviews.length, newCards: d.newCards.length, total: d.reviews.length + d.newCards.length }
  }, [language])
}

export function useWordCount() {
  const { language } = useSettings()
  return useLiveQuery(() => db.words.filter((w) => !isNoteCard(w) && itemLang(w) === language).count(), [language])
}

/** Words that have made it through their first learning steps. */
export function useLearnedCount() {
  const { language } = useSettings()
  return useLiveQuery(
    () => db.words.filter((w) => !isNoteCard(w) && itemLang(w) === language && isLearned(w.srs)).count(),
    [language],
  )
}

export function useBackupDue(): boolean {
  const { lastBackupAt, backupSnoozedUntil } = useSettings()
  return (
    useLiveQuery(async () => {
      const oldest = await db.words.orderBy('createdAt').first()
      return isBackupDue({ lastBackupAt, backupSnoozedUntil }, oldest?.createdAt)
    }, [lastBackupAt, backupSnoozedUntil]) ?? false
  )
}

/**
 * Welcome-flow state. Brand-new users (no words or notes yet) see the welcome screens;
 * people who already have data are treated as onboarded.
 */
export function useOnboarding() {
  return useLiveQuery(async () => {
    const s = (await db.meta.get('settings')) as Settings | undefined
    const hasData = (await db.words.count()) > 0 || (await db.notes.count()) > 0
    return { onboarded: !!s?.onboarded, hasData }
  }, [])
}

const scrollPositions = new Map<string, number>()

/** Returns a long list to where you left it when you come back. `ready` = the list has rendered. */
export function useScrollMemory(ready: boolean) {
  const { key } = useLocation()
  const isBack = useNavigationType() === NavigationType.Pop
  // Restore in a normal effect: it runs after the layout effect that sends every new page to the top.
  useEffect(() => {
    const saved = scrollPositions.get(key)
    if (ready && isBack && saved) window.scrollTo(0, saved)
  }, [ready, key, isBack])
  // Save in a layout effect's cleanup: it runs while the list is still on screen.
  useLayoutEffect(() => {
    if (!ready) return
    return () => {
      scrollPositions.set(key, window.scrollY)
    }
  }, [ready, key])
}
