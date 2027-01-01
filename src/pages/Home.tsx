import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Download, Flame, Settings, Snowflake, TriangleAlert, Zap } from 'lucide-react'
import { getTrickyWords } from '../lib/weakness'
import { Link, useNavigate } from 'react-router'
import { useBackupDue, useDue, useLearnedCount, useSettings, useStreak, useWordCount } from '../hooks'
import { exportBackup, snoozeBackupReminder } from '../lib/backup'
import { addDays, dayKey, parseDayKey } from '../lib/dates'
import { promptInstall, useCanInstall } from '../lib/install'
import { toast } from '../lib/toast'
import { getLanguageMeta, type Language } from '../lib/language'
import { Arabic, ProgressBar, ProgressRing } from '../components/ui'
import { Rise, Stagger } from '../components/motion'
import { StarterPackButton } from '../components/StarterPack'

const SECONDS_PER_CARD = 15

export default function Home() {
  const navigate = useNavigate()
  const settings = useSettings()
  const streak = useStreak()
  const due = useDue()
  const wordCount = useWordCount()
  const learnedCount = useLearnedCount()
  const backupDue = useBackupDue()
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
            <Flame size={22} fill={streak.streak > 0 ? 'currentColor' : 'none'} strokeWidth={2.4} className={goalMet ? 'flicker' : ''} />
            {streak.streak}
          </span>
          <span className="flex items-center gap-1 text-ice" title="Streak freezes">
            <Snowflake size={20} strokeWidth={2.6} />
            {streak.freezes}
          </span>
          <span className="flex items-center gap-1 text-sun-dark" title="Total XP">
            <Zap size={20} fill="currentColor" strokeWidth={2.4} />
            {streak.totalXp.toLocaleString()}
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

      {backupDue && (
        <div className="card mb-3 border-sun/40 bg-sun/10 p-3">
          <div className="font-black">Back up your words</div>
          <div className="text-sm text-muted">They’re saved only on this device. Keep a copy so you can’t lose them.</div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn btn-ghost !py-2.5 !text-sm" onClick={snoozeBackupReminder}>
              Later
            </button>
            <button className="btn btn-sun !py-2.5 !text-sm" onClick={async () => (await exportBackup()) && toast('Backup created')}>
              Back up now
            </button>
          </div>
        </div>
      )}

      {wordCount === 0 ? (
        <div className="card mt-4 p-6 text-center">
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
          <button className="btn btn-ghost mt-3 w-full" onClick={() => navigate('/add?tab=packs')}>
            Browse word packs
          </button>
        </div>
      ) : (
        <Stagger className="space-y-4">
          {/* Today: goal progress and the one main action */}
          <Rise className="card p-5">
            <div className="flex items-center gap-5">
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
                <h1 className="text-2xl leading-tight font-black">
                  {due.total > 0 ? `${due.total} card${due.total === 1 ? '' : 's'} ready` : 'All caught up!'}
                </h1>
                {due.total > 0 && (
                  <div className="mt-1 text-sm font-bold text-muted">
                    {[due.reviews && `${due.reviews} to review`, due.newCards && `${due.newCards} new`].filter(Boolean).join(', ')}
                  </div>
                )}
                <div className="mt-1 text-sm text-muted">
                  {goalMet
                    ? `Goal done. Your ${streak.streak}-day streak is safe.`
                    : streak.streak > 0
                      ? `${goal - todayReviews} more to keep your ${streak.streak}-day streak`
                      : `${goal - todayReviews} more to start a streak`}
                </div>
              </div>
            </div>
            {due.total > 0 ? (
              <button className="btn btn-brand mt-5 w-full !py-4 !text-lg" onClick={() => navigate('/review')}>
                Start review
                <span className="text-sm font-bold normal-case opacity-90">~{Math.max(1, Math.round((due.total * SECONDS_PER_CARD) / 60))} min</span>
              </button>
            ) : (
              <button className="btn btn-sky mt-5 w-full !py-4 !text-lg" onClick={() => navigate('/review?mode=practice')}>
                {goalMet ? 'Practise more' : 'Practise to reach your goal'}
              </button>
            )}
          </Rise>

          {/* Tricky words */}
          {!!tricky && (
            <Rise>
            <button onClick={() => navigate('/review?mode=practice&focus=tricky')} className="card flex w-full items-center gap-3 p-4 text-left active:bg-surface-2">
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
            </Rise>
          )}

          {/* This week */}
          <Rise className="card p-4">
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
          </Rise>

          <Rise className="card divide-y-2 divide-line">
            <Link to="/words" className="block p-4 active:bg-surface-2">
              <div className="flex items-center">
                <span className="flex-1 font-black">
                  {learnedCount ?? 0} <span className="text-muted">of {wordCount} words learned</span>
                </span>
                <ChevronRight size={20} className="text-muted" />
              </div>
              <ProgressBar value={(learnedCount ?? 0) / wordCount} className="mt-2.5" />
            </Link>
            <Link to="/add?tab=packs" className="flex items-center p-4 font-black active:bg-surface-2">
              <span className="flex-1">Add more words</span>
              <ChevronRight size={20} className="text-muted" />
            </Link>
          </Rise>
        </Stagger>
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
