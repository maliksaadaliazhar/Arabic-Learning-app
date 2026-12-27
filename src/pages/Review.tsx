import confetti from 'canvas-confetti'
import { Flame, Snowflake, X, Zap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { db, getSettings, isNoteCard, itemLang, type Settings, type Word } from '../db'
import { buildQueue, comesBackSoon, getDue, getPracticeQueue, recordReview } from '../lib/actions'
import { hasArabic, normalizeLatin } from '../lib/arabic'
import { sfx } from '../lib/sfx'
import { speak } from '../lib/speech'
import { previewIntervals, Rating, State, type Grade } from '../lib/srs'
import { getLanguageMeta } from '../lib/language'
import { Arabic, ProgressBar, SpeakButton } from '../components/ui'
import { RichText } from '../components/RichText'

type Mode = 'flip' | 'mcq'
interface Item {
  key: string
  word: Word
  mode: Mode
  /** English → Arabic */
  reverse: boolean
  options?: Word[]
}

let itemCounter = 0
/** A card you missed / are still learning comes back this many cards later. */
const REQUEUE_GAP = 4

function pickDistractors(word: Word, pool: Word[]): Word[] {
  const meaning = normalizeLatin(word.english)
  const candidates = pool.filter((w) => w.id !== word.id && w.key !== word.key && normalizeLatin(w.english) !== meaning)
  const sameType = candidates.filter((w) => w.type && w.type === word.type)
  const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1])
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

/** How many of each card type this session has planned so far (keeps Mixed mode ~50/50). */
type ModeCounts = { flip: number; mcq: number }

function makeItem(word: Word, pool: Word[], settings: Settings, counts: ModeCounts): Item {
  if (isNoteCard(word)) return { key: `i${itemCounter++}`, word, mode: 'flip', reverse: false }
  const canMcq = pool.length >= 4
  const isNew = word.srs.state === State.New
  let mode: Mode = 'flip'
  if (settings.reviewStyle === 'mcq' && canMcq) mode = 'mcq'
  else if (settings.reviewStyle === 'mixed' && canMcq && !isNew) {
    // A brand-new word is shown as a flip card first so you can see it before being quizzed.
    // Everything else goes to whichever type is behind, so the session ends up about half and half.
    mode = counts.mcq < counts.flip ? 'mcq' : counts.flip < counts.mcq ? 'flip' : Math.random() < 0.5 ? 'mcq' : 'flip'
  }
  const reverse = !isNew && Math.random() < (mode === 'mcq' ? 0.5 : 0.3)
  const item: Item = { key: `i${itemCounter++}`, word, mode, reverse }
  if (mode === 'mcq') {
    const opts = [word, ...pickDistractors(word, pool)]
    if (opts.length < 4) {
      counts.flip++
      return { ...item, mode: 'flip' }
    }
    item.options = opts.sort(() => Math.random() - 0.5)
  }
  counts[item.mode]++
  return item
}

interface SessionStats {
  reviewed: number
  correct: number
  xp: number
  justMetGoal: boolean
  earnedFreeze: boolean
  streak: number
}

export default function Review() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const practice = params.get('mode') === 'practice'
  const unit = params.get('unit') ?? undefined
  const focus = params.get('focus') === 'tricky' ? 'tricky' : undefined

  const [settings, setSettings] = useState<Settings | null>(null)
  const [pool, setPool] = useState<Word[]>([])
  const [items, setItems] = useState<Item[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [busy, setBusy] = useState(false)
  const [stats, setStats] = useState<SessionStats>({ reviewed: 0, correct: 0, xp: 0, justMetGoal: false, earnedFreeze: false, streak: 0 })
  const repeats = useRef(new Map<number, number>())
  const counts = useRef<ModeCounts>({ flip: 0, mcq: 0 })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const s = await getSettings()
      const all = (await db.words.toArray()).filter((w) => !isNoteCard(w) && itemLang(w) === s.language)
      const queue = practice ? await getPracticeQueue({ unit, focus }) : buildQueue(await getDue())
      if (cancelled) return
      setSettings(s)
      setPool(all)
      const c: ModeCounts = { flip: 0, mcq: 0 }
      setItems(queue.map((w) => makeItem(w, all, s, c)))
      counts.current = c
    })()
    return () => {
      cancelled = true
    }
  }, [practice, unit, focus])

  const current = items?.[idx]
  const finished = !!items && items.length > 0 && !current

  const onGrade = useCallback(
    async (rating: Grade, mode: Mode) => {
      if (!current || !settings || busy) return
      setBusy(true)
      try {
        const out = await recordReview({ word: current.word, rating, mode, practice })
        setStats((s) => ({
          reviewed: s.reviewed + 1,
          correct: s.correct + (rating === Rating.Again ? 0 : 1),
          xp: s.xp + out.xp,
          justMetGoal: s.justMetGoal || out.justMetGoal,
          earnedFreeze: s.earnedFreeze || out.earnedFreeze,
          streak: out.justMetGoal ? out.streak : s.streak,
        }))
        const id = out.word.id!
        const times = repeats.current.get(id) ?? 0
        // Practice: words you pressed Again or Hard on come back once more at the end.
        const again = practice ? rating <= Rating.Hard && times < (rating === Rating.Again ? 2 : 1) : comesBackSoon(out.word) && times < 4
        if (again) {
          repeats.current.set(id, times + 1)
          const next = makeItem(out.word, pool, settings, counts.current) // built once, outside the state updater
          // Bring it back a few cards later (not at the very end), so it's spaced out and the card types mix.
          const at = idx + 1 + REQUEUE_GAP
          setItems((prev) => {
            const arr = [...(prev ?? [])]
            arr.splice(Math.min(at, arr.length), 0, next)
            return arr
          })
        }
        setIdx((i) => i + 1)
      } finally {
        setBusy(false)
      }
    },
    [current, settings, busy, practice, pool, idx],
  )

  useEffect(() => {
    if (finished && settings?.soundEffects) sfx.finish()
    if (finished) {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.35 }, colors: ['#1fb37b', '#ffc233', '#3ba8ff', '#ff8a3d', '#8b5cf6'] })
    }
  }, [finished, settings?.soundEffects])

  if (!items || !settings) {
    return <div className="grid min-h-dvh place-items-center text-muted">Loading…</div>
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="text-7xl">🎉</div>
        <h1 className="text-2xl font-black">{!pool.length ? 'No words yet' : focus === 'tricky' ? 'No tricky words!' : 'All caught up!'}</h1>
        <p className="text-muted">
          {!pool.length
            ? 'Add some words first, then come back to review.'
            : focus === 'tricky'
              ? 'You haven’t struggled with any word recently. Nice work! Practise your hardest words anyway?'
              : 'Nothing is due right now. Practise anyway to work on your hardest words — it won’t change their schedule.'}
        </p>
        {pool.length ? (
          <button className="btn btn-brand w-full" onClick={() => navigate('/review?mode=practice', { replace: true })}>
            Practise anyway
          </button>
        ) : (
          <button className="btn btn-brand w-full" onClick={() => navigate('/add', { replace: true })}>
            Add words
          </button>
        )}
        <button className="btn btn-ghost w-full" onClick={() => navigate('/', { replace: true })}>
          Back home
        </button>
      </div>
    )
  }

  if (finished) {
    const accuracy = stats.reviewed ? Math.round((stats.correct / stats.reviewed) * 100) : 0
    return (
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-6 px-6 text-center">
        <motion.div initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', bounce: 0.6 }} className="text-8xl">
          🏆
        </motion.div>
        <div>
          <h1 className="text-3xl font-black text-sun-dark">{practice ? 'Practice complete!' : 'Review complete!'}</h1>
          <p className="mt-1 text-muted">{stats.reviewed} cards reviewed</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-3">
          <StatTile color="var(--color-sun)" label="Total XP" value={`+${stats.xp}`} icon={<Zap size={20} fill="currentColor" />} />
          <StatTile color="var(--color-brand)" label="Accuracy" value={`${accuracy}%`} icon={<span>🎯</span>} />
        </div>
        {stats.justMetGoal && (
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="card flex w-full items-center gap-3 p-4 text-left">
            <Flame className="shrink-0 text-flame" size={40} fill="currentColor" />
            <div>
              <div className="font-black">Daily goal reached!</div>
              <div className="text-sm text-muted">
                {stats.streak} day streak{stats.streak > 1 ? ' — keep it going!' : '. A new streak begins!'}
              </div>
            </div>
          </motion.div>
        )}
        {stats.earnedFreeze && (
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="card flex w-full items-center gap-3 p-4 text-left">
            <Snowflake className="shrink-0 text-ice" size={40} />
            <div>
              <div className="font-black">You earned a streak freeze!</div>
              <div className="text-sm text-muted">It’ll protect your streak if you miss a day.</div>
            </div>
          </motion.div>
        )}
        <button className="btn btn-brand mt-2 w-full" onClick={() => navigate('/', { replace: true })}>
          Continue
        </button>
      </div>
    )
  }

  const progress = idx / items.length
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <div className="safe-top flex items-center gap-3 px-4 pt-3">
        <button onClick={() => navigate('/', { replace: true })} className="grid h-10 w-10 place-items-center rounded-xl text-muted" aria-label="Quit">
          <X size={28} strokeWidth={2.8} />
        </button>
        <ProgressBar value={progress} className="flex-1" />
        <span className="w-12 text-right text-sm font-black text-muted">{items.length - idx} left</span>
      </div>
      {practice && (
        <div className="mt-2 text-center text-xs font-extrabold uppercase tracking-wider text-grape">
          {focus === 'tricky' ? 'Tricky words' : 'Practice'}
          {unit ? ` · ${unit}` : ''} · schedule not changed
        </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div
          key={current!.key}
          initial={{ x: 60, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -60, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="flex flex-1 flex-col"
        >
          {current!.mode === 'flip' ? (
            <FlipCard item={current!} settings={settings} practice={practice} busy={busy} onGrade={(r) => onGrade(r, 'flip')} />
          ) : (
            <MultipleChoice item={current!} settings={settings} busy={busy} onGrade={(r) => onGrade(r, 'mcq')} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function StatTile({ color, label, value, icon }: { color: string; label: string; value: string; icon: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border-2" style={{ borderColor: color }}>
      <div className="py-1 text-xs font-black uppercase tracking-wider text-white" style={{ background: color }}>
        {label}
      </div>
      <div className="flex items-center justify-center gap-1.5 py-3 text-2xl font-black" style={{ color }}>
        {icon}
        {value}
      </div>
    </div>
  )
}

/* ---------------------------------- Flip card ---------------------------------- */

function WordDetails({ word }: { word: Word }) {
  const extras = [word.type, word.gender === 'm' ? 'masculine' : word.gender === 'f' ? 'feminine' : ''].filter(Boolean)
  return (
    <div className="mt-4 w-full space-y-3 text-left">
      {(extras.length > 0 || word.plural || word.root) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {extras.map((e) => (
            <span key={e} className="rounded-full bg-surface-2 px-2.5 py-0.5 font-bold text-muted">
              {e}
            </span>
          ))}
          {word.plural && (
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 font-bold text-muted">
              pl. <Arabic text={word.plural} className="text-base" />
            </span>
          )}
          {word.root && (
            <span className="rounded-full bg-grape/15 px-2.5 py-0.5 font-bold text-grape">
              root <Arabic text={word.root} className="text-base" harakat={false} />
            </span>
          )}
        </div>
      )}
      {word.exampleAr && (
        <div className="rounded-2xl bg-surface-2 p-3">
          <div className="flex items-start gap-2">
            <Arabic text={word.exampleAr} className="block flex-1 text-xl" />
            <SpeakButton text={word.exampleAr} size="sm" />
          </div>
          {word.exampleEn && <div className="mt-1 text-sm text-muted">{word.exampleEn}</div>}
        </div>
      )}
    </div>
  )
}

const GRADES: { g: Grade; label: string; cls: string }[] = [
  { g: Rating.Again, label: 'Again', cls: 'btn-coral' },
  { g: Rating.Hard, label: 'Hard', cls: 'btn-sun' },
  { g: Rating.Good, label: 'Good', cls: 'btn-brand' },
  { g: Rating.Easy, label: 'Easy', cls: 'btn-sky' },
]

function FlipCard({
  item,
  settings,
  practice,
  busy,
  onGrade,
}: {
  item: Item
  settings: Settings
  practice: boolean
  busy: boolean
  onGrade: (g: Grade) => void
}) {
  const { word, reverse } = item
  const [flipped, setFlipped] = useState(false)
  const intervals = useMemo(() => previewIntervals(word.srs), [word.srs])
  const isNew = word.srs.state === State.New

  useEffect(() => {
    if (settings.autoSpeak && !reverse && !isNoteCard(word)) speak(word.arabic, settings.speechRate, settings.language)
  }, [word, reverse, settings.autoSpeak, settings.speechRate, settings.language])

  const flip = () => {
    if (flipped) return
    setFlipped(true)
    if (settings.soundEffects) sfx.flip()
    if (settings.autoSpeak && (reverse || (isNoteCard(word) && hasArabic(word.arabic))))
      speak(word.arabic, settings.speechRate, settings.language)
  }

  const noteCard = isNoteCard(word)
  const front = noteCard ? (
    <>
      <div className="mb-2 text-xs font-black uppercase tracking-wider text-grape">From your notes</div>
      <RichText text={word.english} className="text-2xl font-black" />
    </>
  ) : reverse ? (
    <>
      <div className="mb-2 text-xs font-black uppercase tracking-wider text-muted">Say it in Arabic</div>
      <div className="text-3xl font-black">{word.english}</div>
    </>
  ) : (
    <>
      <Arabic text={word.arabic} className="block text-6xl leading-[1.6]" />
      {settings.showTransliteration && word.transliteration && <div className="mt-1 text-lg font-bold text-muted">{word.transliteration}</div>}
      <SpeakButton text={word.arabic} className="mt-4" />
    </>
  )

  const back = noteCard ? (
    <>
      <RichText text={word.english} className="text-lg font-bold text-muted" />
      <div className="my-3 h-0.5 w-16 rounded bg-line" />
      <RichText text={word.arabic} className="text-2xl font-black" />
      {hasArabic(word.arabic) && <SpeakButton text={word.arabic} className="mt-4" />}
    </>
  ) : (
    <>
      <div className="flex items-center gap-3">
        <SpeakButton text={word.arabic} />
        <Arabic text={word.arabic} className="text-5xl leading-[1.6]" />
      </div>
      {word.transliteration && <div className="text-lg font-bold text-muted">{word.transliteration}</div>}
      <div className="mt-2 text-3xl font-black text-brand-dark dark:text-brand">{word.english}</div>
      <WordDetails word={word} />
    </>
  )

  return (
    <div className="flex flex-1 flex-col px-4 pb-4">
      <div className="mt-4 mb-2 flex h-7 items-center justify-center gap-2">
        {isNew && !practice && (
          <span className="rounded-full bg-sky px-3 py-0.5 text-xs font-black uppercase tracking-wider text-white">{noteCard ? 'New card' : 'New word'}</span>
        )}
        {word.unit && <span className="rounded-full bg-surface-2 px-3 py-0.5 text-xs font-bold text-muted">{word.unit}</span>}
      </div>

      <div className="perspective flex-1" onClick={flip}>
        <motion.div
          className="grid h-full min-h-[340px]"
          style={{ transformStyle: 'preserve-3d' }}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        >
          <div className="card backface-hidden flex flex-col items-center justify-center p-6 text-center [grid-area:1/1] shadow-[0_6px_0_var(--app-line)]">
            {front}
            {!flipped && <div className="mt-auto pt-6 text-sm font-bold text-muted">Tap to reveal</div>}
          </div>
          <div
            className="card backface-hidden flex flex-col items-center justify-center overflow-y-auto p-6 text-center [grid-area:1/1] shadow-[0_6px_0_var(--app-line)]"
            style={{ transform: 'rotateY(180deg)' }}
          >
            {back}
          </div>
        </motion.div>
      </div>

      <div className="safe-bottom mt-5">
        {!flipped ? (
          <button className="btn btn-brand w-full" onClick={flip}>
            Show answer
          </button>
        ) : (
          <>
            <div className="mb-2 text-center text-sm font-bold text-muted">How well did you know it?</div>
            <div className="grid grid-cols-4 gap-2">
              {GRADES.map(({ g, label, cls }) => (
                <button key={g} disabled={busy} className={`btn ${cls} flex-col !gap-0 !px-1 !py-2.5 !text-sm`} onClick={() => onGrade(g)}>
                  {label}
                  {!practice && <span className="text-[11px] font-bold normal-case opacity-90">{intervals[g]}</span>}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/* ------------------------------- Multiple choice ------------------------------- */

function MultipleChoice({ item, settings, busy, onGrade }: { item: Item; settings: Settings; busy: boolean; onGrade: (g: Grade) => void }) {
  const { word, reverse, options = [] } = item
  const langName = getLanguageMeta(settings.language).name
  const longPrompt = reverse ? word.english.length > 24 : word.arabic.length > 18
  const [picked, setPicked] = useState<number | null>(null)
  const correct = picked !== null && options[picked].id === word.id
  const [praise] = useState(() => ['Nice!', 'Great job!', 'Excellent!', 'Correct!', 'You got it!'][Math.floor(Math.random() * 5)])

  useEffect(() => {
    if (settings.autoSpeak && !reverse) speak(word.arabic, settings.speechRate, settings.language)
  }, [word.arabic, reverse, settings.autoSpeak, settings.speechRate, settings.language])

  const choose = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    const ok = options[i].id === word.id
    if (settings.soundEffects) (ok ? sfx.correct : sfx.wrong)()
    if (reverse || ok) speak(word.arabic, settings.speechRate, settings.language)
    navigator.vibrate?.(ok ? 15 : [30, 40, 30])
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 px-4 pb-6">
        <h2 className="mt-6 text-xl font-black">{reverse ? `Pick the ${langName} for` : 'What does this mean?'}</h2>
        <div className="mt-5 mb-6 flex items-center justify-center gap-4">
          {reverse ? (
            <div className={`text-center font-black ${longPrompt ? 'text-2xl leading-snug' : 'text-4xl'}`}>{word.english}</div>
          ) : (
            <>
              <SpeakButton text={word.arabic} size="lg" className="shrink-0" />
              <Arabic text={word.arabic} className={longPrompt ? 'text-right text-4xl leading-[1.6]' : 'text-6xl leading-[1.6]'} />
            </>
          )}
        </div>
        <div className="grid gap-3">
          {options.map((o, i) => {
            const isAnswer = o.id === word.id
            let state = 'border-line bg-surface shadow-[0_4px_0_var(--app-line)]'
            if (picked !== null) {
              if (isAnswer) state = 'border-brand bg-brand-light text-brand-dark shadow-[0_4px_0_var(--color-brand)] dark:bg-brand/20 dark:text-brand'
              else if (i === picked) state = 'border-coral bg-coral-light text-coral-dark shadow-[0_4px_0_var(--color-coral)] dark:bg-coral/20 dark:text-coral'
              else state = 'border-line bg-surface opacity-50'
            }
            return (
              <button
                key={o.id}
                onClick={() => choose(i)}
                disabled={picked !== null}
                className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-2 text-left font-bold transition-all active:translate-y-1 ${state}`}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-current text-sm opacity-60">{i + 1}</span>
                {reverse ? (
                  <Arabic text={o.arabic} className={`flex-1 text-right ${o.arabic.length > 22 ? 'text-2xl' : 'text-3xl'}`} />
                ) : (
                  <span className="flex-1 text-lg">{o.english}</span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <AnimatePresence>
        {picked !== null && (
          <motion.div
            initial={{ y: 120 }}
            animate={{ y: 0 }}
            exit={{ y: 120 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            className="sticky bottom-0 z-20 mt-auto rounded-t-3xl bg-bg shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
          >
            <div
              className={`safe-bottom rounded-t-3xl border-t-2 px-4 pt-4 pb-4 ${
                correct ? 'border-brand/30 bg-brand-light dark:bg-brand/20' : 'border-coral/30 bg-coral-light dark:bg-coral/20'
              }`}
            >
              <div className={`text-2xl font-black ${correct ? 'text-brand-dark dark:text-brand' : 'text-coral-dark dark:text-coral'}`}>
                {correct ? praise : 'Correct answer:'}
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <Arabic text={word.arabic} className={word.arabic.length > 18 ? 'text-2xl' : 'text-3xl'} />
                <span className="font-bold">= {word.english}</span>
              </div>
              <button
                disabled={busy}
                className={`btn mt-3 w-full ${correct ? 'btn-brand' : 'btn-coral'}`}
                onClick={() => onGrade(correct ? Rating.Good : Rating.Again)}
              >
                Continue
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
