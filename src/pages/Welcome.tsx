import confetti from 'canvas-confetti'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Check, ChevronLeft, Download, Flame, Layers, NotebookPen, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { getSettings, saveSettings, type Settings } from '../db'
import { STARTER_COUNT } from '../data/starter'
import { PASHTO_STARTER_COUNT } from '../data/starter-ps'
import { addStarterPack, starterMissingCount } from '../lib/importer'
import { promptInstall, useCanInstall } from '../lib/install'
import { getLanguageMeta, LANGUAGE_LIST, type Language } from '../lib/language'
import { speak } from '../lib/speech'
import { Arabic } from '../components/ui'

type Choices = {
  language: Language
  name: string
  starter: boolean | null
  dailyGoal: number
  showHarakat: boolean
  showTransliteration: boolean
}

const STEPS = ['welcome', 'language', 'name', 'words', 'goal', 'reading', 'done'] as const
type Step = (typeof STEPS)[number]

const GOALS: { value: number; label: string; hint: string; emoji: string }[] = [
  { value: 10, label: 'Casual', hint: '~3 min a day', emoji: '🐢' },
  { value: 20, label: 'Regular', hint: '~5 min a day', emoji: '🚶' },
  { value: 30, label: 'Serious', hint: '~8 min a day', emoji: '🏃' },
  { value: 50, label: 'Intense', hint: '~12 min a day', emoji: '🚀' },
]

export default function Welcome() {
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [saving, setSaving] = useState(false)
  const [added, setAdded] = useState(0)
  const [c, setC] = useState<Choices | null>(null)
  const selectedLang = c?.language ?? 'ar'
  const missing = useLiveQuery(() => starterMissingCount(selectedLang), [selectedLang])

  // Start from the current settings (so replaying the tour keeps your choices).
  useEffect(() => {
    getSettings().then((s: Settings) =>
      setC({
        language: s.language,
        name: s.name,
        starter: null,
        dailyGoal: s.dailyGoal,
        showHarakat: s.showHarakat,
        showTransliteration: s.showTransliteration,
      }),
    )
  }, [])

  if (!c || missing === undefined) return null
  const step: Step = STEPS[i]
  const langMeta = getLanguageMeta(c.language)
  const starterCount = c.language === 'ps' ? PASHTO_STARTER_COUNT : STARTER_COUNT
  const hasStarter = missing === 0
  const go = (delta: number) => {
    setDir(delta)
    setI((x) => Math.max(0, Math.min(STEPS.length - 1, x + delta)))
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
        onboarded: true,
      })
      if (c.starter && !hasStarter) setAdded((await addStarterPack(c.language)).added)
      go(1)
      confetti({ particleCount: 110, spread: 75, origin: { y: 0.4 }, colors: ['#1fb37b', '#ffc233', '#3ba8ff', '#ff8a3d', '#8b5cf6'] })
    } finally {
      setSaving(false)
    }
  }

  const skipAll = async () => {
    await saveSettings({ onboarded: true })
    navigate('/', { replace: true })
  }

  const progress = i / (STEPS.length - 1)

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col overflow-x-hidden">
      {/* Top bar: back + progress + skip */}
      {step !== 'welcome' && step !== 'done' && (
        <div className="safe-top flex items-center gap-3 px-4 pt-3">
          <button onClick={() => go(-1)} className="grid h-10 w-10 place-items-center rounded-xl text-muted" aria-label="Back">
            <ChevronLeft size={28} strokeWidth={2.6} />
          </button>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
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
          className="flex flex-1 flex-col px-6 pb-6"
        >
          {step === 'welcome' && (
            <>
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <motion.img
                  src="/pwa-192x192.png"
                  alt=""
                  className="h-28 w-28"
                  initial={{ scale: 0.4, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', bounce: 0.55, duration: 0.8 }}
                />
                <button className="mt-6" onClick={() => speak(langMeta.greeting, 0.85, c.language)} aria-label="Hear the greeting">
                  <Arabic text={langMeta.greeting} lang={c.language} className="text-5xl text-brand" harakat />
                </button>
                <h1 className="mt-1 text-3xl font-black">Welcome to Kalimat!</h1>
                <p className="mt-2 text-muted">Your own place to revise the words you learn — a few minutes a day, so you never forget them.</p>
                <ul className="mt-6 w-full space-y-3 text-left">
                  <Feature icon={<BookOpen size={22} />} color="var(--color-sky)" title="Collect your words" text="Add your own words or import them in seconds with AI." />
                  <Feature icon={<Layers size={22} />} color="var(--color-brand)" title="Review just in time" text="Each word comes back right before you’d forget it." />
                  <Feature icon={<Flame size={22} fill="currentColor" />} color="var(--color-flame)" title="Build a streak" text="Hit your daily goal and watch the fire grow." />
                  <Feature icon={<NotebookPen size={22} />} color="var(--color-grape)" title="Keep notes" text="Write down rules and tips as you learn them." />
                </ul>
              </div>
              <p className="mb-3 text-center text-sm text-muted">No sign-up — everything stays on your phone.</p>
              <button className="btn btn-brand w-full !py-4 !text-lg" onClick={() => go(1)}>
                Get started
              </button>
            </>
          )}

          {step === 'language' && (
            <StepBody
              emoji="🌍"
              title="Which language are you learning?"
              text="You can switch languages any time in Settings — each keeps its own word list."
              footer={
                <button className="btn btn-brand w-full" onClick={() => go(1)}>
                  Continue
                </button>
              }
            >
              <div className="space-y-3">
                {LANGUAGE_LIST.map((l) => (
                  <Option
                    key={l.code}
                    selected={c.language === l.code}
                    onClick={() => setC({ ...c, language: l.code, starter: null })}
                    icon={<Arabic text={l.nativeName} lang={l.code} className="text-3xl leading-none" harakat />}
                    title={l.name}
                    text={l.code === 'ps' ? `${PASHTO_STARTER_COUNT} starter words available` : `${STARTER_COUNT} starter words available`}
                  />
                ))}
              </div>
            </StepBody>
          )}

          {step === 'name' && (
            <StepBody
              emoji="👋"
              title="What should we call you?"
              text="Just a first name or nickname — it’s only used to greet you."
              footer={
                <button className="btn btn-brand w-full" onClick={() => go(1)}>
                  {c.name.trim() ? 'Continue' : 'Skip for now'}
                </button>
              }
            >
              <input
                className="input !py-3.5 text-center !text-xl font-black"
                placeholder="Your name"
                value={c.name}
                maxLength={30}
                autoComplete="given-name"
                onChange={(e) => setC({ ...c, name: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && go(1)}
              />
              {c.name.trim() && (
                <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 text-center text-lg font-bold">
                  <Arabic text={langMeta.hello} lang={c.language} className="text-3xl text-brand" />, {c.name.trim()}! 😊
                </motion.p>
              )}
            </StepBody>
          )}

          {step === 'words' && (
            <StepBody
              emoji="📚"
              title="Want some words to start with?"
              text={hasStarter ? 'You already have the starter pack.' : 'Our starter pack has the basics most beginners learn first. You can always add your own words too.'}
              footer={
                <button className="btn btn-brand w-full" disabled={!hasStarter && c.starter === null} onClick={() => go(1)}>
                  Continue
                </button>
              }
            >
              {hasStarter ? (
                <div className="card flex items-center gap-3 p-4">
                  <Check className="text-brand" size={28} strokeWidth={3} />
                  <span className="font-bold">Starter pack already added</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <Option
                    selected={c.starter === true}
                    onClick={() => setC({ ...c, starter: true })}
                    icon={<Arabic text={langMeta.starterBadge} lang={c.language} className="text-3xl leading-none" />}
                    title={`Yes, add ${starterCount} ${langMeta.name} starter words`}
                    text="Greetings, family, food, places, verbs, numbers…"
                  />
                  <Option
                    selected={c.starter === false}
                    onClick={() => setC({ ...c, starter: false })}
                    icon={<span className="text-3xl">✍️</span>}
                    title="No, I’ll add my own"
                    text={`Start empty and add your own ${langMeta.name} words.`}
                  />
                </div>
              )}
            </StepBody>
          )}

          {step === 'goal' && (
            <StepBody
              emoji="🎯"
              title="Pick a daily goal"
              text="How many reviews a day? Reaching it keeps your streak alive. You can change it any time."
              footer={
                <button className="btn btn-brand w-full" onClick={() => go(1)}>
                  Continue
                </button>
              }
            >
              <div className="space-y-2.5">
                {GOALS.map((g) => (
                  <Option
                    key={g.value}
                    selected={c.dailyGoal === g.value}
                    onClick={() => setC({ ...c, dailyGoal: g.value })}
                    icon={<span className="text-2xl">{g.emoji}</span>}
                    title={`${g.label} · ${g.value} reviews`}
                    text={g.hint}
                    compact
                  />
                ))}
              </div>
            </StepBody>
          )}

          {step === 'reading' && (
            <StepBody
              emoji="👀"
              title={`How do you read ${langMeta.name}?`}
              text="This sets how words look on your cards. Change it later in Settings."
              footer={
                <button className="btn btn-brand w-full" disabled={saving} onClick={finish}>
                  {saving ? 'Setting up…' : 'Finish setup'}
                </button>
              }
            >
              {langMeta.hasHarakat && (
                <div className="mb-4 space-y-3">
                  <Option
                    selected={c.showHarakat}
                    onClick={() => setC({ ...c, showHarakat: true })}
                    icon={<Arabic text="كِتَابٌ" lang="ar" className="text-3xl leading-none" harakat />}
                    title="With vowel marks"
                    text="Show harakat — easier while learning."
                    compact
                  />
                  <Option
                    selected={!c.showHarakat}
                    onClick={() => setC({ ...c, showHarakat: false })}
                    icon={<Arabic text="كتاب" lang="ar" className="text-3xl leading-none" harakat={false} />}
                    title="Without vowel marks"
                    text="Like real-world Arabic — more of a challenge."
                    compact
                  />
                </div>
              )}
              <label className="card flex cursor-pointer items-center gap-3 p-4">
                <div className="flex-1">
                  <div className="font-black">Show transliteration</div>
                  <div className="text-sm text-muted">
                    e.g. “{langMeta.sampleTranslit}” under the {langMeta.name}, before you flip.
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="h-6 w-6 accent-[var(--color-brand)]"
                  checked={c.showTransliteration}
                  onChange={(e) => setC({ ...c, showTransliteration: e.target.checked })}
                />
              </label>
            </StepBody>
          )}

          {step === 'done' && <Done name={c.name.trim()} added={added} />}
      </motion.div>
    </div>
  )
}

function Feature({ icon, color, title, text }: { icon: ReactNode; color: string; title: string; text: string }) {
  return (
    <li className="flex items-center gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}>
        {icon}
      </span>
      <div>
        <div className="font-black">{title}</div>
        <div className="text-sm text-muted">{text}</div>
      </div>
    </li>
  )
}

function StepBody({ emoji, title, text, children, footer }: { emoji: string; title: string; text: string; children: ReactNode; footer: ReactNode }) {
  return (
    <>
      <div className="flex-1 pt-6">
        <div className="text-5xl">{emoji}</div>
        <h1 className="mt-3 text-2xl leading-tight font-black">{title}</h1>
        <p className="mt-1 mb-6 text-muted">{text}</p>
        {children}
      </div>
      <div className="safe-bottom pt-4">{footer}</div>
    </>
  )
}

function Option({
  selected,
  onClick,
  icon,
  title,
  text,
  compact,
}: {
  selected: boolean
  onClick: () => void
  icon: ReactNode
  title: string
  text: string
  compact?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-4 rounded-2xl border-2 text-left transition-all active:translate-y-0.5 ${compact ? 'p-3' : 'p-4'} ${
        selected ? 'border-sky bg-sky/10 shadow-[0_4px_0_var(--color-sky)]' : 'border-line bg-surface shadow-[0_4px_0_var(--app-line)]'
      }`}
    >
      <span className="grid h-12 w-14 shrink-0 place-items-center">{icon}</span>
      <span className="flex-1">
        <span className={`block font-black ${selected ? 'text-sky' : ''}`}>{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${selected ? 'border-sky bg-sky text-white' : 'border-line'}`}>
        {selected && <Check size={14} strokeWidth={4} />}
      </span>
    </button>
  )
}

function Done({ name, added }: { name: string; added: number }) {
  const navigate = useNavigate()
  const canInstall = useCanInstall()
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <motion.div initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.6 }} className="text-8xl">
          🎉
        </motion.div>
        <h1 className="mt-4 text-3xl font-black">You’re all set{name ? `, ${name}` : ''}!</h1>
        <p className="mt-2 text-muted">
          {added > 0 ? `${added} starter words are ready. Let’s do your first review!` : 'Add the words you’ve learned and start your first review.'}
        </p>
        {canInstall && (
          <button onClick={promptInstall} className="card mt-6 flex w-full items-center gap-3 border-sky/40 bg-sky/10 p-4 text-left">
            <Download className="text-sky" />
            <div className="flex-1">
              <div className="font-black">Install Kalimat</div>
              <div className="text-sm text-muted">Open it from your home screen like a normal app.</div>
            </div>
          </button>
        )}
      </div>
      <div className="safe-bottom space-y-3">
        {added > 0 ? (
          <button className="btn btn-brand w-full !py-4 !text-lg" onClick={() => navigate('/review', { replace: true })}>
            <Sparkles size={20} /> Start first review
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
