import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Flame, Settings, Snowflake, TriangleAlert, Zap } from 'lucide-react'
import { getTrickyWords } from '../lib/weakness'
import { motion } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { useDue, useSettings, useStreak, useWordCount } from '../hooks'
import { addDays, dayKey, parseDayKey } from '../lib/dates'
import { promptInstall, useCanInstall } from '../lib/install'
import { getLanguageMeta, type Language } from '../lib/language'
import { Arabic, ProgressRing } from '../components/ui'
import { StarterPackButton } from '../components/StarterPack'

export default function Home() {
  const navigate = useNavigate()
  const settings = useSettings()
  const streak = useStreak()
  const due = useDue()
  const wordCount = useWordCount()
  const canInstall = useCanInstall()
  const tricky = useLiveQuery(() => getTrickyWords(settings.language).then((w) => w.length), [settings.language])
  const langMeta = getLanguageMeta(settings.language)

  if (!streak || !due || wordCount === undefined) return null

  const goal = settings.dailyGoal
  const todayReviews = streak.today.reviews
  const goalMet = streak.today.goalMet
  const today = dayKey()
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

  return (
    <div className="px-4">
      {/* Top bar */}
      <div className="safe-top flex items-center justify-between pt-3 pb-2">
        <div className="flex items-center gap-2">
          <img src="/pwa-64x64.png" alt="" className="h-9 w-9" />
          <span className="text-2xl font-black tracking-tight">Kalimat</span>
        </div>
        <div className="flex items-center gap-3 font-black">
          <span className={`flex items-center gap-1 ${streak.streak > 0 ? 'text-flame' : 'text-muted'}`} title="Day streak">
            <Flame size={22} fill={streak.streak > 0 ? 'currentColor' : 'none'} strokeWidth={2.4} />
            {streak.streak}
          </span>
          <span className="flex items-center gap-1 text-ice" title="Streak freezes">
            <Snowflake size={20} strokeWidth={2.6} />
            {streak.freezes}
          </span>
          <span className="flex items-center gap-1 text-sun-dark" title="Total XP">
            <Zap size={20} fill="currentColor" strokeWidth={2.4} />
            {streak.totalXp}
          </span>
          <Link to="/settings" aria-label="Settings" className="-mr-1 grid h-9 w-9 place-items-center rounded-xl text-muted active:bg-surface-2">
            <Settings size={22} strokeWidth={2.4} />
          </Link>
        </div>
      </div>

      <Greeting name={settings.name} lang={settings.language} />

      {canInstall && (
        <button onClick={promptInstall} className="card mb-3 flex w-full items-center gap-3 border-sky/40 bg-sky/10 p-3 text-left">
          <Download className="text-sky" />
          <div className="flex-1">
            <div className="font-black">Install Kalimat</div>
            <div className="text-sm text-muted">Add it to your home screen — works offline.</div>
          </div>
        </button>
      )}

      {wordCount === 0 ? (
        <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card mt-4 p-6 text-center">
          <div className="text-6xl">👋</div>
          <h2 className="mt-3 text-2xl font-black">{settings.language === 'ps' ? 'Pa khayr raaghalay!' : 'Ahlan wa sahlan!'}</h2>
          <p className="font-arabic text-2xl" dir="rtl" lang={langMeta.htmlLang}>
            {langMeta.greeting}
          </p>
          <p className="mt-2 text-muted">
            Add the {langMeta.name} words you’re learning and Kalimat will tell you exactly when to revise each one.
          </p>
          <StarterPackButton className="mt-5" />
          <button className="btn btn-brand mt-3 w-full" onClick={() => navigate('/add')}>
            Add your own words
          </button>
        </motion.div>
      ) : (
        <>
          {/* Daily goal */}
          <div className="card mt-2 flex items-center gap-5 p-5">
            <ProgressRing value={todayReviews / goal} size={104} stroke={11} color={goalMet ? 'var(--color-sun)' : 'var(--color-brand)'}>
              <div className="text-center leading-none">
                {goalMet ? (
                  <span className="text-4xl">⭐</span>
                ) : (
                  <>
                    <div className="text-2xl font-black">{todayReviews}</div>
                    <div className="text-xs font-bold text-muted">/ {goal}</div>
                  </>
                )}
              </div>
            </ProgressRing>
            <div className="flex-1">
              <div className="text-xs font-black uppercase tracking-wider text-muted">Daily goal</div>
              <div className="mt-0.5 text-lg leading-snug font-black">
                {goalMet
                  ? 'Done for today! 🎉'
                  : todayReviews === 0
                    ? `Review ${goal} cards today`
                    : `${goal - todayReviews} more to go`}
              </div>
              <div className="mt-1 text-sm text-muted">
                {goalMet
                  ? `Your ${streak.streak}-day streak is safe.`
                  : streak.streak > 0
                    ? `Keep your ${streak.streak}-day streak alive 🔥`
                    : 'Start a new streak today!'}
              </div>
            </div>
          </div>

          {/* Review CTA */}
          <div className="card mt-4 overflow-hidden">
            <div className="p-5">
              {due.total > 0 ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-black text-brand">{due.total}</span>
                    <span className="text-lg font-black">cards to review</span>
                  </div>
                  <div className="mt-1 flex gap-3 text-sm font-bold text-muted">
                    <span>🔁 {due.reviews} due</span>
                    <span>✨ {due.newCards} new</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-black">All caught up! ✅</div>
                  <div className="mt-1 text-sm text-muted">
                    No cards due right now.{!goalMet && ' Practise your weakest words to reach your goal.'}
                  </div>
                </>
              )}
            </div>
            <div className="px-5 pb-5">
              {due.total > 0 ? (
                <button className="btn btn-brand w-full !py-4 !text-lg" onClick={() => navigate('/review')}>
                  Start review
                </button>
              ) : (
                <button className="btn btn-sky w-full !py-4 !text-lg" onClick={() => navigate('/review?mode=practice')}>
                  Practise anyway
                </button>
              )}
            </div>
          </div>

          {/* Tricky words */}
          {!!tricky && (
            <button onClick={() => navigate('/review?mode=practice&focus=tricky')} className="card mt-4 flex w-full items-center gap-3 p-4 text-left active:bg-surface-2">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-coral/15 text-coral">
                <TriangleAlert size={26} strokeWidth={2.6} />
              </span>
              <span className="flex-1">
                <span className="block font-black">
                  {tricky} tricky word{tricky === 1 ? '' : 's'}
                </span>
                <span className="block text-sm text-muted">Words you marked Hard or got wrong recently.</span>
              </span>
              <span className="btn btn-coral !px-3 !py-2 !text-xs">Practise</span>
            </button>
          )}

          {/* This week */}
          <div className="card mt-4 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-muted">This week</span>
              <Link to="/stats" className="text-sm font-black text-sky">
                Stats
              </Link>
            </div>
            <div className="flex justify-between">
              {week.map((d) => {
                const rec = streak.days.get(d)
                const isToday = d === today
                const label = parseDayKey(d).toLocaleDateString(undefined, { weekday: 'narrow' })
                let cls = 'bg-surface-2 text-muted'
                let icon: ReactNode = null
                if (rec?.goalMet) {
                  cls = 'bg-flame text-white'
                  icon = <Flame size={18} fill="currentColor" />
                } else if (rec?.frozen) {
                  cls = 'bg-ice text-white'
                  icon = <Snowflake size={18} />
                }
                return (
                  <div key={d} className="flex flex-col items-center gap-1.5">
                    <span className={`text-xs font-black ${isToday ? 'text-ink' : 'text-muted'}`}>{label}</span>
                    <div className={`grid h-9 w-9 place-items-center rounded-full ${cls} ${isToday && !rec?.goalMet ? 'ring-2 ring-flame ring-offset-2 ring-offset-surface' : ''}`}>
                      {icon}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link to="/words" className="card p-4">
              <div className="text-3xl font-black">{wordCount}</div>
              <div className="text-sm font-bold text-muted">words learned</div>
            </Link>
            <Link to="/add" className="card p-4">
              <div className="text-3xl">➕</div>
              <div className="text-sm font-bold text-muted">add new words</div>
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

function Greeting({ name, lang }: { name: string; lang: Language }) {
  const [h] = useState(() => new Date().getHours())
  const g =
    lang === 'ps'
      ? h >= 4 && h < 12
        ? { text: 'سهار مو پخیر', en: 'Good morning' }
        : h >= 12 && h < 17
          ? { text: 'سلام', en: 'Hello' }
          : { text: 'ماښام مو پخیر', en: 'Good evening' }
      : h >= 4 && h < 12
        ? { text: 'صَبَاحُ الْخَيْرِ', en: 'Good morning' }
        : h >= 12 && h < 17
          ? { text: 'مَرْحَبًا', en: 'Hello' }
          : { text: 'مَسَاءُ الْخَيْرِ', en: 'Good evening' }
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <Arabic text={g.text} lang={lang} className="text-2xl text-brand" harakat />
      <span className="text-lg font-black">
        {g.en}
        {name ? `, ${name}` : ''}! 👋
      </span>
    </div>
  )
}
