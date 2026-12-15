import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_SETTINGS, isNoteCard, itemLang, type Settings, type StreakMeta } from './db'
import { dayKey } from './lib/dates'
import { computeStreak, emptyDay } from './lib/streak'
import { getDue } from './lib/actions'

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
