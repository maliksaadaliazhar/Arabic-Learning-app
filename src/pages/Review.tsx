import { Flame, Snowflake, Undo2, X, Zap } from 'lucide-react'
import { AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { db, getSettings, isNoteCard, itemLang, saveSettings, type ReviewMode, type Settings, type Word } from '../db'
import { buildQueue, comesBackSoon, getDue, getPracticeQueue, recordReview } from '../lib/actions'
import { hasArabic } from '../lib/arabic'
import { celebrate, haptic } from '../lib/celebrate'
import { emptyCounts, makeItem, randomPraise, type Item, type ModeCounts } from '../lib/session'
import { sfx } from '../lib/sfx'
import { hasVoice, speak } from '../lib/speech'
import { previewIntervals, Rating, State, type Grade } from '../lib/srs'
import { getLanguageMeta } from '../lib/language'
import { toast } from '../lib/toast'
import { CountUp, Rise, Stagger } from '../components/motion'
import { Arabic, ProgressBar, SpeakButton } from '../components/ui'
import { FeedbackBar } from '../components/FeedbackBar'
import { TypeAnswer } from '../components/TypeAnswer'
import { RichText } from '../components/RichText'

/** A card you missed / are still learning comes back this many cards later. */
const REQUEUE_GAP = 4

interface SessionStats {
  reviewed: number
  correct: number
  xp: number
  justMetGoal: boolean
  earnedFreeze: boolean
  streak: number
  /** 0–1. Only moves forward, even when missed cards are added back to the session. */
  progress: number
  /** Correct answers in a row. */
  combo: number
  /** Words you got wrong at least once. */
  missed: Word[]
}

const EMPTY_STATS: SessionStats = { reviewed: 0, correct: 0, xp: 0, justMetGoal: false, earnedFreeze: false, streak: 0, progress: 0, combo: 0, missed: [] }

/** How many missed words the summary lists. */
const MISSED_SHOWN = 5

/** Cheer every this many correct answers in a row. */
const COMBO_EVERY = 5

/** Everything needed to step back one card. */
interface LastStep {
  undo: () => Promise<void>
  items: Item[]
  idx: number
  stats: SessionStats
  wordId: number
  times: number
}

/** Each visit is a fresh session, including going straight from one to another. */
export default function Review() {
  const { key } = useLocation()
  return <Session key={key} />
}

function Session() {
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
  const [stats, setStats] = useState<SessionStats>(EMPTY_STATS)
  const [last, setLast] = useState<LastStep | null>(null)
  const repeats = useRef(new Map<number, number>())
  const counts = useRef<ModeCounts>(emptyCounts())

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const s = await getSettings()
      const all = (await db.words.toArray()).filter((w) => !isNoteCard(w) && itemLang(w) === s.language)
      const queue = practice ? await getPracticeQueue({ unit, focus }) : buildQueue(await getDue())
      if (cancelled) return
      setSettings(s)
      setPool(all)
      const c = emptyCounts()
      setItems(queue.map((w) => makeItem(w, all, s, c, hasVoice(s.language))))
      counts.current = c
    })()
    return () => {
      cancelled = true
    }
  }, [practice, unit, focus])

  const current = items?.[idx]
  const finished = !!items && items.length > 0 && !current

  const onGrade = useCallback(
    async (rating: Grade, mode: ReviewMode) => {
      if (!current || !items || !settings || busy) return
      setBusy(true)
      try {
        const out = await recordReview({ word: current.word, rating, mode, practice })
        const id = out.word.id!
        const times = repeats.current.get(id) ?? 0
        const wrong = rating === Rating.Again
        // Practice: words you pressed Again or Hard on come back once more at the end.
        const again = practice ? rating <= Rating.Hard && times < (rating === Rating.Again ? 2 : 1) : comesBackSoon(out.word) && times < 4
        const combo = wrong ? 0 : stats.combo + 1
        setLast({ undo: out.undo, items, idx, stats, wordId: id, times })
        setStats({
          reviewed: stats.reviewed + 1,
          correct: stats.correct + (wrong ? 0 : 1),
          xp: stats.xp + out.xp,
          justMetGoal: stats.justMetGoal || out.justMetGoal,
          earnedFreeze: stats.earnedFreeze || out.earnedFreeze,
          streak: out.justMetGoal ? out.streak : stats.streak,
          progress: Math.max(stats.progress, (idx + 1) / (items.length + (again ? 1 : 0))),
          combo,
          missed: wrong && !stats.missed.some((w) => w.id === id) ? [...stats.missed, out.word] : stats.missed,
        })
        if (out.justMetGoal) {
          toast(`Daily goal reached! ${out.streak}-day streak`, 'fire')
          if (settings.soundEffects) sfx.combo()
        } else if (combo > 0 && combo % COMBO_EVERY === 0) {
          toast(`${combo} in a row!`, 'fire')
          if (settings.soundEffects) sfx.combo()
        }
        if (!settings.seenGradeHint && mode === 'flip') {
          setSettings({ ...settings, seenGradeHint: true })
          await saveSettings({ seenGradeHint: true })
        }
        if (again) {
          repeats.current.set(id, times + 1)
          const next = makeItem(out.word, pool, settings, counts.current, hasVoice(settings.language)) // built once, outside the state updater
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
    [current, items, settings, busy, practice, pool, idx, stats],
  )

  const undoLast = async () => {
    if (!last || busy) return
    setBusy(true)
    try {
      await last.undo()
      // A new key gives the card a clean, unanswered start.
      setItems(last.items.map((it, n) => (n === last.idx ? { ...it, key: `${it.key}-again` } : it)))
      setIdx(last.idx)
      setStats(last.stats)
      repeats.current.set(last.wordId, last.times)
      setLast(null)
      toast('Last answer undone', 'info')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (finished && settings?.soundEffects) sfx.finish()
    if (finished) celebrate()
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
              : 'Nothing is due right now. Practise anyway to work on your hardest words.'}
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
    return <Summary stats={stats} practice={practice} />
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <div className="safe-top flex items-center gap-3 px-4 pt-3">
        <button onClick={() => navigate('/', { replace: true })} className="grid h-10 w-10 place-items-center rounded-xl text-muted" aria-label="Quit">
          <X size={28} strokeWidth={2.8} />
        </button>
        <ProgressBar value={stats.progress} className="flex-1" />
        <span className="text-right text-sm font-black text-muted">{items.length - idx} left</span>
        <button
          onClick={undoLast}
          disabled={!last || busy}
          className="grid h-10 w-10 place-items-center rounded-xl text-muted transition-opacity disabled:opacity-30"
          aria-label="Undo last answer"
        >
          <Undo2 size={24} strokeWidth={2.6} />
        </button>
      </div>
      {practice && (
        <div className="mt-2 text-center text-xs font-extrabold uppercase tracking-wider text-grape">
          {focus === 'tricky' ? 'Tricky words' : 'Practice'}
          {unit ? ` · ${unit}` : ''}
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
          ) : current!.mode === 'type' ? (
            <TypeAnswer word={current!.word} pool={pool} settings={settings} busy={busy} onGrade={(r) => onGrade(r, 'type')} />
          ) : (
            <MultipleChoice item={current!} settings={settings} busy={busy} onGrade={(r) => onGrade(r, current!.mode)} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Summary({ stats, practice }: { stats: SessionStats; practice: boolean }) {
  const navigate = useNavigate()
  const accuracy = stats.reviewed ? Math.round((stats.correct / stats.reviewed) * 100) : 0
  const title = accuracy >= 90 ? 'Brilliant session!' : accuracy >= 60 ? 'Nice work!' : 'Good effort!'
  return (
    <div className="safe-bottom mx-auto flex min-h-dvh max-w-lg flex-col px-6">
      <Stagger className="flex flex-1 flex-col items-center justify-center gap-5 py-8 text-center">
        <motion.div initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', bounce: 0.6 }} className="text-8xl">
          🏆
        </motion.div>
        <Rise>
          <h1 className="text-3xl font-black">{title}</h1>
          <p className="mt-1 text-muted">
            {stats.reviewed} card{stats.reviewed === 1 ? '' : 's'} {practice ? 'practised' : 'reviewed'}
          </p>
        </Rise>
        <Rise className="grid w-full grid-cols-2 gap-3">
          <StatTile color="var(--color-sun-dark)" label="XP earned" icon={<Zap size={20} fill="currentColor" />}>
            <CountUp value={stats.xp} prefix="+" />
          </StatTile>
          <StatTile color="var(--color-brand)" label="Accuracy" icon={<span>🎯</span>}>
            <CountUp value={accuracy} suffix="%" />
          </StatTile>
        </Rise>
        {stats.justMetGoal && (
          <Rise className="card flex w-full items-center gap-3 p-4 text-left">
            <Flame className="flicker shrink-0 text-flame" size={40} fill="currentColor" />
            <div>
              <div className="font-black">Daily goal reached!</div>
              <div className="text-sm text-muted">{stats.streak > 1 ? `${stats.streak} days in a row. Keep it going!` : 'A new streak begins!'}</div>
            </div>
          </Rise>
        )}
        {stats.earnedFreeze && (
          <Rise className="card flex w-full items-center gap-3 p-4 text-left">
            <Snowflake className="shrink-0 text-ice" size={40} />
            <div>
              <div className="font-black">You earned a streak freeze!</div>
              <div className="text-sm text-muted">It’ll protect your streak if you miss a day.</div>
            </div>
          </Rise>
        )}
        {stats.missed.length > 0 && (
          <Rise className="card w-full p-4 text-left">
            <h2 className="font-black">Worth another look</h2>
            <ul className="mt-1 divide-y-2 divide-line">
              {stats.missed.slice(0, MISSED_SHOWN).map((w) => (
                <li key={w.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate font-bold">{w.english}</span>
                  {isNoteCard(w) ? (
                    <span className="max-w-1/2 truncate text-muted">{w.arabic}</span>
                  ) : (
                    <>
                      <Arabic text={w.arabic} className="text-2xl" />
                      <SpeakButton text={w.arabic} size="sm" />
                    </>
                  )}
                </li>
              ))}
            </ul>
            {stats.missed.length > MISSED_SHOWN && <p className="mt-1 text-sm text-muted">and {stats.missed.length - MISSED_SHOWN} more</p>}
          </Rise>
        )}
      </Stagger>
      <div className="space-y-3 pb-6">
        <button className="btn btn-brand w-full" onClick={() => navigate('/', { replace: true })}>
          Done
        </button>
        {stats.missed.length > 0 && (
          <button className="btn btn-ghost w-full" onClick={() => navigate('/review?mode=practice&focus=tricky', { replace: true })}>
            Practise tricky words
          </button>
        )}
      </div>
    </div>
  )
}

function StatTile({ color, label, children, icon }: { color: string; label: string; children: ReactNode; icon: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border-2" style={{ borderColor: color }}>
      <div className="py-1 text-xs font-black uppercase tracking-wider text-white" style={{ background: color }}>
        {label}
      </div>
      <div className="flex items-center justify-center gap-1.5 py-3 text-2xl font-black" style={{ color }}>
        {icon}
        {children}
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

const GRADES: { g: Grade; label: string; cls: string; meaning: string }[] = [
  { g: Rating.Again, label: 'Again', cls: 'btn-coral', meaning: 'I didn’t know it' },
  { g: Rating.Hard, label: 'Hard', cls: 'btn-sun', meaning: 'I got it, but only just' },
  { g: Rating.Good, label: 'Good', cls: 'btn-brand', meaning: 'I remembered it' },
  { g: Rating.Easy, label: 'Easy', cls: 'btn-sky', meaning: 'I knew it instantly' },
]

/** How far a card must be dragged to count as a swipe. */
const SWIPE_DISTANCE = 100

/** Calls `onKey` for keys pressed outside text fields. Buttons keep handling Enter and Space themselves. */
function useKeys(onKey: (key: string) => void) {
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
      if (target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return
      if (e.key === ' ') e.preventDefault() // don't scroll the page
      onKey(e.key)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
}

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
    haptic.tap()
    if (settings.soundEffects) sfx.flip()
    if (settings.autoSpeak && (reverse || (isNoteCard(word) && hasArabic(word.arabic))))
      speak(word.arabic, settings.speechRate, settings.language)
  }

  // Swipe right = Good, left = Again.
  const x = useMotionValue(0)
  const tilt = useTransform(x, [-200, 200], [-7, 7])
  const goodOpacity = useTransform(x, [20, SWIPE_DISTANCE], [0, 1])
  const againOpacity = useTransform(x, [-SWIPE_DISTANCE, -20], [1, 0])

  useKeys((key) => {
    if (!flipped && (key === ' ' || key === 'Enter')) flip()
    else if (flipped && !busy && GRADES[Number(key) - 1]) onGrade(GRADES[Number(key) - 1].g)
  })

  const noteCard = isNoteCard(word)
  const front = noteCard ? (
    <>
      <div className="mb-2 text-xs font-black uppercase tracking-wider text-grape">From your notes</div>
      <RichText text={word.english} className="text-2xl font-black" />
    </>
  ) : reverse ? (
    <>
      <div className="mb-2 text-xs font-black uppercase tracking-wider text-muted">Say it in {getLanguageMeta(settings.language).name}</div>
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

      <motion.div
        className="perspective relative flex-1"
        onClick={flip}
        style={{ x, rotate: tilt }}
        drag={flipped && !busy ? 'x' : false}
        dragSnapToOrigin
        dragElastic={0.7}
        onDragEnd={(_, { offset }) => {
          if (Math.abs(offset.x) < SWIPE_DISTANCE) return
          haptic.good()
          onGrade(offset.x > 0 ? Rating.Good : Rating.Again)
        }}
      >
        <motion.span
          style={{ opacity: goodOpacity }}
          className="pointer-events-none absolute top-4 left-4 z-10 -rotate-12 rounded-xl border-4 border-brand bg-surface px-3 py-1 text-xl font-black text-brand uppercase"
          aria-hidden
        >
          Good
        </motion.span>
        <motion.span
          style={{ opacity: againOpacity }}
          className="pointer-events-none absolute top-4 right-4 z-10 rotate-12 rounded-xl border-4 border-coral bg-surface px-3 py-1 text-xl font-black text-coral uppercase"
          aria-hidden
        >
          Again
        </motion.span>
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
      </motion.div>

      <div className="safe-bottom mt-5">
        {!flipped ? (
          <button className="btn btn-brand w-full" onClick={flip}>
            Show answer
          </button>
        ) : (
          <>
            {settings.seenGradeHint ? (
              <div className="mb-2 text-center text-sm font-bold text-muted">{isNew ? 'Did you know this one?' : 'How well did you know it?'}</div>
            ) : (
              <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mb-3 rounded-2xl bg-surface-2 p-3 text-sm">
                <div className="font-black">Your answer sets when you’ll see this again</div>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3">
                  {GRADES.map((g) => (
                    <div key={g.g} className="contents">
                      <dt className="font-black">{g.label}</dt>
                      <dd className="text-muted">{g.meaning}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-1 text-muted">You can also swipe: right for Good, left for Again.</p>
              </motion.div>
            )}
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

/* ------------------------- Multiple choice & listening ------------------------------- */

function MultipleChoice({ item, settings, busy, onGrade }: { item: Item; settings: Settings; busy: boolean; onGrade: (g: Grade) => void }) {
  const { word, reverse, options = [] } = item
  const listen = item.mode === 'listen'
  const langName = getLanguageMeta(settings.language).name
  const longPrompt = reverse ? word.english.length > 24 : word.arabic.length > 18
  const [picked, setPicked] = useState<number | null>(null)
  const correct = picked !== null && options[picked].id === word.id
  const [praise] = useState(randomPraise)

  useEffect(() => {
    if (listen || (settings.autoSpeak && !reverse)) speak(word.arabic, settings.speechRate, settings.language)
  }, [word.arabic, listen, reverse, settings.autoSpeak, settings.speechRate, settings.language])

  const choose = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    const ok = options[i].id === word.id
    if (settings.soundEffects) (ok ? sfx.correct : sfx.wrong)()
    if (reverse || ok) speak(word.arabic, settings.speechRate, settings.language)
    if (ok) haptic.good()
    else haptic.bad()
  }

  useKeys((key) => {
    if (options[Number(key) - 1]) choose(Number(key) - 1)
  })

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 px-4 pb-6">
        <h2 className="mt-6 text-xl font-black">{listen ? 'What do you hear?' : reverse ? `Pick the ${langName} for` : 'What does this mean?'}</h2>
        <div className="mt-5 mb-6 flex items-center justify-center gap-4">
          {listen ? (
            <SpeakButton text={word.arabic} size="lg" className="my-4 scale-125" />
          ) : reverse ? (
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
              <motion.button
                key={o.id}
                animate={picked === i ? (isAnswer ? { scale: [1, 1.04, 1] } : { x: [0, -8, 8, -5, 5, 0] }) : undefined}
                transition={{ duration: 0.35 }}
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
              </motion.button>
            )
          })}
        </div>
      </div>

      {picked !== null && (
        <FeedbackBar
          tone={correct ? 'good' : 'bad'}
          title={correct ? praise : 'Correct answer:'}
          word={word}
          busy={busy}
          autoFocus
          onContinue={() => onGrade(correct ? Rating.Good : Rating.Again)}
        />
      )}
    </div>
  )
}
