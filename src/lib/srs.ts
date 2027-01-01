import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs'
import type { SrsState, Word } from '../db'
import { endOfToday, formatInterval } from './dates'

const scheduler = fsrs({ enable_fuzz: true, request_retention: 0.9 })

export { Rating, State }
export type { Grade }

export function newSrs(now = new Date()): SrsState {
  return fromCard(createEmptyCard(now))
}

export function toCard(s: SrsState): Card {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    scheduled_days: s.scheduled_days,
    learning_steps: s.learning_steps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as Card['state'],
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  }
}

export function fromCard(c: Card): SrsState {
  return {
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.getTime() : null,
  }
}

const PRACTICE_COOLDOWN_MS = 12 * 60 * 60 * 1000

/** Apply a grade and return the new SRS state. */
export function grade(s: SrsState, g: Grade, now = new Date()): SrsState {
  return fromCard(scheduler.next(toCard(s), now, g).card)
}

/**
 * Grade a practice review with guardrails:
 * - New cards and Again (lapses) update FSRS normally.
 * - Hard/Good/Easy on a card already reviewed within 12h updates difficulty and
 *   last_review, but caps stability and keeps due/scheduled_days unchanged so
 *   same-day practice cannot artificially inflate Mastered status.
 */
export function gradePractice(s: SrsState, g: Grade, now = new Date()): SrsState {
  const next = grade(s, g, now)
  const reviewedRecently = s.last_review != null && now.getTime() - s.last_review < PRACTICE_COOLDOWN_MS
  if (s.state !== State.New && g !== Rating.Again && reviewedRecently) {
    return {
      ...next,
      stability: Math.min(next.stability, s.stability),
      scheduled_days: s.scheduled_days,
      due: s.due,
    }
  }
  return next
}

/** Interval labels for the four grade buttons. */
export function previewIntervals(s: SrsState, now = new Date()): Record<Grade, string> {
  const p = scheduler.repeat(toCard(s), now)
  const label = (g: Grade) => formatInterval(p[g].card.due.getTime() - now.getTime())
  return {
    [Rating.Again]: label(Rating.Again),
    [Rating.Hard]: label(Rating.Hard),
    [Rating.Good]: label(Rating.Good),
    [Rating.Easy]: label(Rating.Easy),
  } as Record<Grade, string>
}

/** Cards in (re)learning come back within minutes; let them in a bit early. */
export const LEARN_AHEAD_MS = 20 * 60 * 1000

export function isLearning(s: SrsState) {
  return s.state === State.Learning || s.state === State.Relearning
}

/** Has the word made it through its first learning steps? (Forgetting it later doesn't undo that.) */
export function isLearned(s: SrsState) {
  return s.state === State.Review || s.state === State.Relearning
}

/** Is a started card due for review now? (New cards are handled separately.) */
export function isDue(w: Word, now = Date.now()): boolean {
  if (w.srs.state === State.New) return false
  if (isLearning(w.srs)) return w.srs.due <= now + LEARN_AHEAD_MS
  return w.srs.due <= endOfToday(new Date(now))
}

export type Strength = 'new' | 'learning' | 'young' | 'strong' | 'mastered'

export function strength(s: SrsState): Strength {
  if (s.state === State.New) return 'new'
  if (isLearning(s)) return 'learning'
  if (s.stability >= 60) return 'mastered'
  if (s.stability >= 14) return 'strong'
  return 'young'
}

export const STRENGTH_META: Record<Strength, { label: string; color: string; level: number }> = {
  new: { label: 'New', color: 'var(--color-sky)', level: 0 },
  learning: { label: 'Learning', color: 'var(--color-coral)', level: 1 },
  young: { label: 'Getting there', color: 'var(--color-sun)', level: 2 },
  strong: { label: 'Strong', color: 'var(--color-brand)', level: 3 },
  mastered: { label: 'Mastered', color: 'var(--color-grape)', level: 4 },
}

export const XP_FOR: Record<number, number> = { 1: 3, 2: 6, 3: 10, 4: 12 }
