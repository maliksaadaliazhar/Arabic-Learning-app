// Turns the words picked for a session into exercises (flip, multiple choice, listening, typing).
import { isNoteCard, type ReviewMode, type Settings, type Word } from '../db'
import { hasArabic, normalizeLatin } from './arabic'
import { State } from './srs'

export interface Item {
  key: string
  word: Word
  mode: ReviewMode
  /** English → Arabic */
  reverse: boolean
  options?: Word[]
}

/** How many of each card type this session has planned so far (keeps Mixed mode balanced). */
export type ModeCounts = Record<ReviewMode, number>
export const emptyCounts = (): ModeCounts => ({ flip: 0, mcq: 0, listen: 0, type: 0 })

/** Longer phrases are tedious to type on a phone. */
const MAX_TYPED_LENGTH = 24

const PRAISE = ['Nice!', 'Great job!', 'Excellent!', 'Correct!', 'You got it!']
export const randomPraise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)]

function shuffle<T>(a: T[]): T[] {
  return a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1])
}

export function pickDistractors(word: Word, pool: Word[]): Word[] {
  const meaning = normalizeLatin(word.english)
  const candidates = pool.filter((w) => w.id !== word.id && w.key !== word.key && normalizeLatin(w.english) !== meaning)
  const sameType = candidates.filter((w) => w.type && w.type === word.type)
  const chosen: Word[] = []
  const seen = new Set<string>()
  for (const w of [...shuffle(sameType), ...shuffle(candidates)]) {
    const m = normalizeLatin(w.english)
    if (seen.has(m) || seen.has(w.key)) continue
    seen.add(m)
    seen.add(w.key)
    chosen.push(w)
    if (chosen.length === 3) break
  }
  return chosen
}

let itemCounter = 0

/** Builds one exercise and counts it. `canListen` says whether this device can speak the language. */
export function makeItem(word: Word, pool: Word[], settings: Settings, counts: ModeCounts, canListen: boolean): Item {
  const key = `i${itemCounter++}`
  if (isNoteCard(word)) return { key, word, mode: 'flip', reverse: false }

  const isNew = word.srs.state === State.New
  const distractors = pool.length >= 4 ? pickDistractors(word, pool) : []
  const canChoose = distractors.length === 3

  let mode: ReviewMode = 'flip'
  if (settings.reviewStyle === 'mcq' && canChoose) mode = 'mcq'
  else if (settings.reviewStyle === 'mixed' && !isNew) {
    // A brand-new word is shown as a flip card first so you can see it before being quizzed.
    // Everything else goes to whichever type is furthest behind, so the session stays varied.
    const modes: ReviewMode[] = ['flip']
    if (canChoose) modes.push('mcq')
    if (canChoose && canListen && settings.listeningCards) modes.push('listen')
    // Typing is the hardest, so wait until the word is past its first learning steps.
    if (settings.typingCards && word.srs.state === State.Review && hasArabic(word.arabic) && word.arabic.length <= MAX_TYPED_LENGTH)
      modes.push('type')
    const fewest = Math.min(...modes.map((m) => counts[m]))
    mode = shuffle(modes.filter((m) => counts[m] === fewest))[0]
  }

  counts[mode]++
  const reverse = mode === 'type' || (mode !== 'listen' && !isNew && Math.random() < (mode === 'mcq' ? 0.5 : 0.3))
  const item: Item = { key, word, mode, reverse }
  if (mode === 'mcq' || mode === 'listen') item.options = shuffle([word, ...distractors])
  return item
}
