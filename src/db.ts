import Dexie, { type EntityTable } from 'dexie'
import type { Language } from './lib/language'
import type { ThemeMode } from './lib/theme'

/** Spaced-repetition state, stored with plain numbers so it survives JSON backups. */
export interface SrsState {
  due: number
  stability: number
  difficulty: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  /** 0 New, 1 Learning, 2 Review, 3 Relearning */
  state: number
  last_review: number | null
}

export interface Word {
  id?: number
  arabic: string
  /** Normalised Arabic (no harakat) for duplicates and search. */
  key: string
  transliteration: string
  english: string
  type: string
  gender: string
  plural: string
  root: string
  exampleAr: string
  exampleEn: string
  unit: string
  tags: string[]
  notes: string
  createdAt: number
  /** Duplicated from srs.due so it can be indexed. */
  due: number
  srs: SrsState
  /** Set when this card was made from a note (front = english, back = arabic field). */
  noteId?: number
  /** Language of this word ('ar' when omitted, preserving existing Arabic data). */
  lang?: Language
}

export const NOTE_CATEGORIES = ['Grammar', 'Pronunciation', 'Vocabulary', 'Phrases', 'Other'] as const
export type NoteCategory = (typeof NOTE_CATEGORIES)[number]

export interface Note {
  id?: number
  /** 'note' = title + body; 'quick' = one-line tip */
  kind: 'note' | 'quick'
  title: string
  body: string
  category: NoteCategory
  pinned: boolean
  createdAt: number
  updatedAt: number
  /** Language of this note ('ar' when omitted, preserving existing Arabic data). */
  lang?: Language
}

/** Cards made from notes are reviewed like words but kept out of word lists. */
export const isNoteCard = (w: Word) => w.noteId != null

/** Resolve a word or note's language (legacy records without lang belong to Arabic). */
export const itemLang = (x: { lang?: Language }): Language => x.lang ?? 'ar'

/** Kinds of exercise a card can be shown as. */
export type ReviewMode = 'flip' | 'mcq' | 'listen' | 'type'

export interface ReviewLog {
  id?: number
  wordId: number
  ts: number
  day: string
  /** 1 Again, 2 Hard, 3 Good, 4 Easy */
  rating: number
  mode: ReviewMode
  practice: boolean
  wasNew: boolean
  xp: number
}

export interface DayRecord {
  day: string
  reviews: number
  xp: number
  goalMet: boolean
  frozen: boolean
}

export interface Settings {
  id: 'settings'
  dailyGoal: number
  newPerDay: number
  reviewStyle: 'mixed' | 'flip' | 'mcq'
  /** Include listening / typing exercises in the Mixed review style. */
  listeningCards: boolean
  typingCards: boolean
  showHarakat: boolean
  showTransliteration: boolean
  autoSpeak: boolean
  speechRate: number
  soundEffects: boolean
  /** What the app calls you (optional). */
  name: string
  /** Has the welcome/setup flow been completed (or skipped)? */
  onboarded: boolean
  /** Color theme preference. */
  theme: ThemeMode
  /** Active learning language ('ar' by default so existing users stay on Arabic). */
  language: Language
  /** When the last backup was exported or restored (0 = never). */
  lastBackupAt: number
  /** Hide the backup reminder until this time. */
  backupSnoozedUntil: number
  /** Has the explanation of the Again/Hard/Good/Easy buttons been shown? */
  seenGradeHint: boolean
}

export interface StreakMeta {
  id: 'streak'
  freezes: number
  /** Last day for which missed-day handling has been applied. */
  checkedThrough: string
  /** Day on which a freeze was last awarded (avoids double awards). */
  lastFreezeAward: string
  bestStreak: number
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  dailyGoal: 20,
  newPerDay: 15,
  reviewStyle: 'mixed',
  listeningCards: true,
  typingCards: true,
  showHarakat: true,
  showTransliteration: true,
  autoSpeak: false,
  speechRate: 0.85,
  soundEffects: true,
  name: '',
  onboarded: false,
  theme: 'system',
  language: 'ar',
  lastBackupAt: 0,
  backupSnoozedUntil: 0,
  seenGradeHint: false,
}

export const db = new Dexie('kalimat') as Dexie & {
  words: EntityTable<Word, 'id'>
  reviews: EntityTable<ReviewLog, 'id'>
  days: EntityTable<DayRecord, 'day'>
  meta: EntityTable<Settings | StreakMeta, 'id'>
  notes: EntityTable<Note, 'id'>
}

db.version(1).stores({
  words: '++id, key, due, unit, createdAt, *tags',
  reviews: '++id, wordId, ts, day',
  days: 'day',
  meta: 'id',
})

db.version(2).stores({
  notes: '++id, kind, category, updatedAt',
})

export async function getSettings(): Promise<Settings> {
  const s = (await db.meta.get('settings')) as Settings | undefined
  return { ...DEFAULT_SETTINGS, ...s }
}

export async function saveSettings(patch: Partial<Omit<Settings, 'id'>>) {
  const current = await getSettings()
  await db.meta.put({ ...current, ...patch, id: 'settings' })
}
