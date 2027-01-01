import 'fake-indexeddb/auto'
import { db, DEFAULT_SETTINGS, saveSettings, type Settings, type SrsState, type Word } from '../src/db'
import type { Language } from '../src/lib/language'
import { candidateToWord } from '../src/lib/importer'

export const DAY = 24 * 60 * 60 * 1000

export async function resetDb(settings: Partial<Settings> = {}) {
  await Promise.all([db.words, db.reviews, db.days, db.meta, db.notes].map((t) => t.clear()))
  await saveSettings({ ...DEFAULT_SETTINGS, ...settings })
}

let id = 1
export function makeWord(over: Partial<Word> = {}, srs: Partial<SrsState> = {}, lang: Language = 'ar'): Word {
  const { arabic = 'كِتَاب', english = 'book' } = over
  const base = candidateToWord(
    { arabic, english, transliteration: '', type: '', gender: '', plural: '', root: '', exampleAr: '', exampleEn: '', unit: '', tags: [] },
    Date.now(),
    lang,
  )
  const state = { ...base.srs, ...srs }
  return { ...base, id: id++, ...over, srs: state, due: state.due }
}

export const reviewed = (now = Date.now()): Partial<SrsState> => ({
  state: 2, stability: 10, difficulty: 5, reps: 4, scheduled_days: 7, last_review: now - 2 * DAY, due: now + 5 * DAY,
})
