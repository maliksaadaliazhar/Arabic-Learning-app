import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, Download, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { FirstLesson } from '../components/FirstLesson'
import { CountUp } from '../components/motion'
import { Arabic } from '../components/ui'
import { ARABIC_PACKS, type WordPack } from '../data/packs'
import { STARTER_PACK } from '../data/starter'
import { PASHTO_STARTER_PACK } from '../data/starter-ps'
import { getSettings, saveSettings, type Settings } from '../db'
import { celebrate, haptic } from '../lib/celebrate'
import { addPack, packMissingCount } from '../lib/importer'
import { promptInstall, useCanInstall } from '../lib/install'
import { getLanguageMeta, LANGUAGE_LIST, type Language } from '../lib/language'
import { recordLesson } from '../lib/lesson'
import { speak } from '../lib/speech'

const STEPS = ['welcome', 'language', 'level', 'lesson', 'packs', 'goal', 'done'] as const
type Step = (typeof STEPS)[number]

type Reading = Pick<Settings, 'showHarakat' | 'showTransliteration'>
const LEVELS: { id: string; emoji: string; title: string; text: string; reading: Reading; needsHarakat?: boolean }[] = [
  { id: 'new', emoji: '🌱', title: 'I’m just starting', text: 'Show the Latin spelling to help me read.', reading: { showHarakat: true, showTransliteration: true } },
  { id: 'slow', emoji: '📖', title: 'I can read slowly', text: 'Hide the Latin spelling until I flip.', reading: { showHarakat: true, showTransliteration: false } },
  {
    id: 'well',
    emoji: '🚀',
    title: 'I read comfortably',
    text: 'Hide vowel marks too, like in real life.',
    reading: { showHarakat: false, showTransliteration: false },
    needsHarakat: true,
  },
]

const GOALS: { value: number; newPerDay: number; label: string; minutes: number; emoji: string }[] = [
  { value: 10, newPerDay: 5, label: 'Casual', minutes: 3, emoji: '🐢' },
  { value: 20, newPerDay: 10, label: 'Regular', minutes: 5, emoji: '🚶' },
  { value: 30, newPerDay: 15, label: 'Serious', minutes: 8, emoji: '🏃' },
  { value: 50, newPerDay: 25, label: 'Intense', minutes: 12, emoji: '🚀' },
]

type PackChoice = Pick<WordPack, 'id' | 'emoji' | 'title' | 'text' | 'unit'> & { words: { arabic: string; english: string }[] }

function packsFor(lang: Language): PackChoice[] {
  const starter = lang === 'ps' ? PASHTO_STARTER_PACK : STARTER_PACK
  const basics = { ...starter, id: 'starter', emoji: '👋', title: 'Everyday basics', text: 'Greetings, family, places and verbs.' }
  return lang === 'ps' ? [basics] : [basics, ...ARABIC_PACKS]
}

interface Choices extends Reading {
  language: Language
  name: string
  dailyGoal: number
  packs: string[]
}

export default function Welcome() {
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [saving, setSaving] = useState(false)
  const [added, setAdded] = useState(0)
  const [missed, setMissed] = useState<Set<string> | null>(null)
  const [firstRun, setFirstRun] = useState(true)
  const [c, setC] = useState<Choices | null>(null)

  // Start from the current settings (so replaying the tour keeps your choices).
  useEffect(() => {
    getSettings().then((s) => {
      setFirstRun(!s.onboarded)
      setC({
        language: s.language,
        name: s.name,
        dailyGoal: s.dailyGoal,
        showHarakat: s.showHarakat,
        showTransliteration: s.showTransliteration,
        packs: ['starter'],
      })
    })
  }, [])

  const lang = c?.language ?? 'ar'
  const missing = useLiveQuery(async () => {
    const counts = await Promise.all(packsFor(lang).map(async (p) => [p.id, await packMissingCount(p, lang)] as const))
    return Object.fromEntries(counts)
  }, [lang])

  if (!c || !missing) return null
  const step: Step = STEPS[i]
  const meta = getLanguageMeta(c.language)
  const packs = packsFor(c.language)
  const chosen = packs.filter((p) => c.packs.includes(p.id) && missing[p.id])
  const chosenWords = chosen.reduce((n, p) => n + missing[p.id], 0)

  const go = (delta: number) => {
    setDir(delta)
    setI((x) => Math.max(0, Math.min(STEPS.length - 1, x + delta)))
    window.scrollTo(0, 0)
  }
  const set = (patch: Partial<Choices>) => {
    haptic.tap()
    setC({ ...c, ...patch })
  }

  const finish = async () => {
    setSaving(true)
    try {
      await saveSettings({
        language: c.language,
        name: c.name.trim(),
        dailyGoal: c.dailyGoal,
        showHarakat: c.showHarakat,
        showTransliteration: c.showTransliteration,
        // Match the pace to the goal, but don't override a choice made earlier in Settings.
        ...(firstRun && { newPerDay: GOALS.find((g) => g.value === c.dailyGoal)?.newPerDay }),
        onboarded: true,
      })
      let total = 0
      for (const p of chosen) total += (await addPack(p, c.language)).added
      if (missed) await recordLesson(c.language, missed)
      setAdded(total)
      go(1)
      celebrate()
    } finally {
      setSaving(false)
    }
  }

  const skipAll = async () => {
    // Keep whatever was already chosen on the way here.
    await saveSettings({
      language: c.language,
      name: c.name.trim(),
      showHarakat: c.showHarakat,
      showTransliteration: c.showTransliteration,
      onboarded: true,
    })
    navigate('/', { replace: true })
  }

  const next = (label = 'Continue') => (
    <button className="btn btn-brand w-full" onClick={() => go(1)}>
      {label}
    </button>
  )

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col overflow-x-hidden">
      {step !== 'welcome' && step !== 'done' && (
        <div className="safe-top flex items-center gap-3 px-4 pt-3">
          <button onClick={() => go(-1)} className="grid h-10 w-10 place-items-center rounded-xl text-muted" aria-label="Back">
            <ChevronLeft size={28} strokeWidth={2.6} />
          </button>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${(i / (STEPS.length - 1)) * 100}%` }} />
          </div>
          <button onClick={skipAll} className="text-sm font-black text-muted uppercase">
            Skip
          </button>
        </div>
      )}

      {/* Re-keyed per step: the new step slides in immediately (no waiting on an exit animation). */}
      <motion.div
        key={step}
        initial={{ x: dir * 60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.22 }}
        className="safe-bottom flex flex-1 flex-col px-6"
      >
        <div className="flex flex-1 flex-col pb-6">
          {step === 'welcome' && (
            <>
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <FloatingWords />
                <button onClick={() => speak(meta.greeting, 0.85, c.language)} aria-label="Hear the greeting">
                  <Arabic text={meta.greeting} lang={c.language} className="text-5xl text-brand" harakat />
                </button>
                <h1 className="mt-3 text-3xl leading-tight font-black">Learn words that stick</h1>
                <p className="mt-3 max-w-xs text-lg text-muted">Kalimat brings each word back just before you’d forget it. A few minutes a day is enough.</p>
              </div>
              <button className="btn btn-brand w-full !py-4 !text-lg" onClick={() => go(1)}>
                Learn my first 3 words
              </button>
              <p className="mt-4 text-center text-sm text-muted">No sign-up. Everything stays on your phone.</p>
              {!firstRun && (
                <button className="mt-3 text-sm font-black text-muted uppercase" onClick={skipAll}>
                  Close tour
                </button>
              )}
            </>
          )}

          {step === 'language' && (
            <StepBody title="What are you learning?" text="You can switch any time. Each language keeps its own words." footer={next()}>
              <div className="space-y-3">
                {LANGUAGE_LIST.map((l) => (
                  <Option
                    key={l.code}
                    selected={c.language === l.code}
                    onClick={() => {
                      if (l.code !== c.language) setMissed(null) // a lesson only counts for its own language
                      set({ language: l.code, packs: ['starter'] })
                    }}
                    icon={<Arabic text={l.nativeName} lang={l.code} className="text-2xl leading-none" harakat />}
                    title={l.name}
                    text={`Start with “${l.hello}”`}
                  />
                ))}
              </div>
              <label className="mt-7 block font-black">
                What should we call you? <span className="font-bold text-muted">(optional)</span>
                <input
                  className="input mt-2"
                  placeholder="First name or nickname"
                  value={c.name}
                  maxLength={30}
                  autoComplete="given-name"
                  onChange={(e) => setC({ ...c, name: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && go(1)}
                />
              </label>
            </StepBody>
          )}

          {step === 'level' && (
            <StepBody title={`How well do you read ${meta.name}?`} text="This is how your cards will look. You can change it in Settings." footer={next()}>
              <div className="card mb-5 flex h-36 flex-col items-center justify-center" aria-hidden>
                <Arabic text={meta.sampleWord} lang={c.language} harakat={c.showHarakat} className="text-5xl leading-[1.6]" />
                <motion.span animate={{ opacity: c.showTransliteration ? 1 : 0 }} className="font-bold text-muted">
                  {meta.sampleTranslit}
                </motion.span>
              </div>
              <div className="space-y-3">
                {LEVELS.filter((l) => meta.hasHarakat || !l.needsHarakat).map((l) => (
                  <Option
                    key={l.id}
                    selected={c.showTransliteration === l.reading.showTransliteration && (!meta.hasHarakat || c.showHarakat === l.reading.showHarakat)}
                    onClick={() => set(l.reading)}
                    icon={<span className="text-2xl">{l.emoji}</span>}
                    title={l.title}
                    text={l.text}
                  />
                ))}
              </div>
            </StepBody>
          )}

          {step === 'lesson' && (
            <FirstLesson
              lang={c.language}
              harakat={c.showHarakat}
              onDone={(m) => {
                setMissed(m)
                go(1)
              }}
            />
          )}

          {step === 'packs' && (
            <StepBody
              title="Three words down! What’s next?"
              text="Pick the topics you want. They’ll be added to your reviews a few at a time."
              footer={next(chosenWords ? `Add ${chosenWords} words` : 'I’ll add my own words')}
            >
              <div className="space-y-2.5">
                {packs.map((p) => (
                  <Option
                    key={p.id}
                    multi
                    selected={!missing[p.id] || c.packs.includes(p.id)}
                    disabled={!missing[p.id]}
                    onClick={() => set({ packs: c.packs.includes(p.id) ? c.packs.filter((x) => x !== p.id) : [...c.packs, p.id] })}
                    icon={<span className="text-2xl">{p.emoji}</span>}
                    title={p.title}
                    text={missing[p.id] ? `${p.words.length} words. ${p.text}` : 'Already in your words'}
                  />
                ))}
              </div>
            </StepBody>
          )}

          {step === 'goal' && (
            <StepBody
              title="Pick a daily goal"
              text="Reach it each day to build a streak. Small and steady works best."
              footer={
                <button className="btn btn-brand w-full" disabled={saving} onClick={finish}>
                  {saving ? 'Setting up…' : `Commit to ${c.dailyGoal} reviews a day`}
                </button>
              }
            >
              <div className="space-y-2.5">
                {GOALS.map((g) => (
                  <Option
                    key={g.value}
                    selected={c.dailyGoal === g.value}
                    onClick={() => set({ dailyGoal: g.value })}
                    icon={<span className="text-2xl">{g.emoji}</span>}
                    title={`${g.label}: about ${g.minutes} min`}
                    text={firstRun ? `${g.value} reviews, up to ${g.newPerDay} new words a day` : `${g.value} reviews a day`}
                  />
                ))}
              </div>
            </StepBody>
          )}

          {step === 'done' && <Done name={c.name.trim()} learned={missed ? 3 : 0} added={added} goal={c.dailyGoal} />}
        </div>
      </motion.div>
    </div>
  )
}

const FLOATING = [
  { text: 'كِتَاب', className: 'top-2 left-2 text-3xl text-sky', delay: 0 },
  { text: 'بَيْت', className: 'top-0 right-6 text-4xl text-flame', delay: 0.4 },
  { text: 'نُور', className: 'bottom-4 left-8 text-4xl text-grape', delay: 0.8 },
  { text: 'قَلَم', className: 'right-1 bottom-0 text-3xl text-sun-dark', delay: 1.2 },
]

function FloatingWords() {
  return (
    <div className="relative mb-6 h-48 w-72" aria-hidden>
      {FLOATING.map((w, n) => (
        <motion.span
          key={w.text}
          className={`absolute ${w.className}`}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.25 + n * 0.12, type: 'spring', bounce: 0.5 }}
        >
          <motion.span
            className="block"
            animate={{ y: [0, -9, 0] }}
            transition={{ repeat: Infinity, duration: 3.2, delay: w.delay, ease: 'easeInOut' }}
          >
            <Arabic text={w.text} lang="ar" harakat />
          </motion.span>
        </motion.span>
      ))}
      <motion.img
        src="/pwa-192x192.png"
        alt=""
        className="absolute top-1/2 left-1/2 -mt-14 -ml-14 h-28 w-28"
        initial={{ scale: 0.4, rotate: -15 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', bounce: 0.55, duration: 0.8 }}
      />
    </div>
  )
}

function StepBody({ title, text, children, footer }: { title: string; text: string; children: ReactNode; footer: ReactNode }) {
  return (
    <>
      <div className="flex-1 pt-7">
        <h1 className="text-3xl leading-tight font-black">{title}</h1>
        <p className="mt-2 mb-6 text-muted">{text}</p>
        {children}
      </div>
      <div className="sticky bottom-0 -mx-6 bg-bg px-6 pt-4 pb-2">{footer}</div>
    </>
  )
}

function Option({
  selected,
  onClick,
  icon,
  title,
  text,
  multi,
  disabled,
}: {
  selected: boolean
  onClick: () => void
  icon: ReactNode
  title: string
  text: string
  /** Several can be chosen (square tick box instead of a round one). */
  multi?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all active:translate-y-0.5 disabled:opacity-60 ${
        selected ? 'border-sky bg-sky/10 shadow-[0_4px_0_var(--color-sky)]' : 'border-line bg-surface shadow-[0_4px_0_var(--app-line)]'
      }`}
    >
      <span className="grid h-12 w-16 shrink-0 place-items-center">{icon}</span>
      <span className="flex-1">
        <span className={`block font-black ${selected ? 'text-sky' : ''}`}>{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <span className={`grid h-6 w-6 shrink-0 place-items-center border-2 ${multi ? 'rounded-lg' : 'rounded-full'} ${selected ? 'border-sky bg-sky text-white' : 'border-line'}`}>
        {selected && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.6, duration: 0.35 }}>
            <Check size={14} strokeWidth={4} />
          </motion.span>
        )}
      </span>
    </button>
  )
}

function Done({ name, learned, added, goal }: { name: string; learned: number; added: number; goal: number }) {
  const navigate = useNavigate()
  const canInstall = useCanInstall()
  const facts = [
    { value: learned, label: 'words started', color: 'text-brand' },
    { value: added, label: 'words added', color: 'text-sky' },
    { value: goal, label: 'reviews a day', color: 'text-flame' },
  ].filter((f) => f.value > 0)
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <motion.div initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.6 }} className="text-8xl">
          🎉
        </motion.div>
        <h1 className="mt-4 text-3xl font-black">You’re on your way{name ? `, ${name}` : ''}!</h1>
        <div className="mt-6 flex w-full justify-center gap-3">
          {facts.map((f) => (
            <div key={f.label} className="card flex-1 px-2 py-4">
              <div className={`text-3xl font-black ${f.color}`}>
                <CountUp value={f.value} />
              </div>
              <div className="text-sm font-bold text-muted">{f.label}</div>
            </div>
          ))}
        </div>
        {canInstall && (
          <button onClick={promptInstall} className="card mt-5 flex w-full items-center gap-3 border-sky/40 bg-sky/10 p-4 text-left">
            <Download className="text-sky" />
            <div className="flex-1">
              <div className="font-black">Install Kalimat</div>
              <div className="text-sm text-muted">Open it from your home screen like a normal app.</div>
            </div>
          </button>
        )}
      </div>
      <div className="space-y-3 pt-6">
        {added > 0 ? (
          <button className="btn btn-brand w-full !py-4 !text-lg" onClick={() => navigate('/review', { replace: true })}>
            <Sparkles size={20} /> Keep going
          </button>
        ) : (
          <button className="btn btn-brand w-full !py-4 !text-lg" onClick={() => navigate('/add', { replace: true })}>
            Add my words
          </button>
        )}
        <button className="btn btn-ghost w-full" onClick={() => navigate('/', { replace: true })}>
          Go to home
        </button>
      </div>
    </>
  )
}
