import { useLiveQuery } from 'dexie-react-hooks'
import { Flame, Trophy, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { CountUp } from '../components/motion'
import { db, isNoteCard, itemLang } from '../db'
import { useSettings, useStreak } from '../hooks'
import { addDays, dayKey, endOfToday, parseDayKey } from '../lib/dates'
import { State, STRENGTH_META, strength, type Strength } from '../lib/srs'
import { PageHeader } from '../components/ui'

const WEEKS = 17

/** Bars grow from nothing when the page opens. */
const grow = (side: 'width' | 'height', size: string) => ({
  initial: { [side]: 0 },
  animate: { [side]: size },
  transition: { duration: 0.7, ease: 'easeOut' as const },
})

function Tile({ icon, value, label, color }: { icon: ReactNode; value: ReactNode; label: string; color: string }) {
  return (
    <div className="card flex items-center gap-3 p-3">
      <div className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}>
        {icon}
      </div>
      <div>
        <div className="text-xl leading-tight font-black">{value}</div>
        <div className="text-xs font-bold text-muted">{label}</div>
      </div>
    </div>
  )
}

export default function Stats() {
  const { language } = useSettings()
  const streak = useStreak()
  const allCards = useLiveQuery(() => db.words.filter((w) => itemLang(w) === language).toArray(), [language])

  if (!streak || !allCards) return null
  const words = allCards.filter((w) => !isNoteCard(w))

  // Strength breakdown
  const order: Strength[] = ['new', 'learning', 'young', 'strong', 'mastered']
  const counts = Object.fromEntries(order.map((s) => [s, 0])) as Record<Strength, number>
  words.forEach((w) => counts[strength(w.srs)]++)

  // Heatmap: columns are weeks (Mon→Sun rows), ending this week.
  const today = dayKey()
  const todayDate = parseDayKey(today)
  const dow = (todayDate.getDay() + 6) % 7 // Monday = 0
  const start = addDays(today, -dow - (WEEKS - 1) * 7)
  const cells: { day: string; reviews: number; goal: boolean; frozen: boolean; future: boolean }[] = []
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = addDays(start, i)
    const rec = streak.days.get(d)
    cells.push({ day: d, reviews: rec?.reviews ?? 0, goal: !!rec?.goalMet, frozen: !!rec?.frozen, future: d > today })
  }
  const max = Math.max(1, ...cells.map((c) => c.reviews))
  const cellColor = (c: (typeof cells)[number]) => {
    if (c.future) return 'transparent'
    if (c.frozen && !c.reviews) return 'var(--color-ice)'
    if (!c.reviews) return 'var(--app-surface-2)'
    const t = 0.25 + 0.75 * (c.reviews / max)
    return `color-mix(in srgb, var(--color-brand) ${Math.round(t * 100)}%, var(--app-surface-2))`
  }

  // Forecast for the next 7 days
  const forecast = Array.from({ length: 7 }, (_, i) => {
    const end = endOfToday(parseDayKey(addDays(today, i)))
    const startMs = i === 0 ? 0 : endOfToday(parseDayKey(addDays(today, i - 1)))
    return {
      label: i === 0 ? 'Today' : parseDayKey(addDays(today, i)).toLocaleDateString(undefined, { weekday: 'short' }),
      n: allCards.filter((w) => w.srs.state !== State.New && w.due > startMs && w.due <= end).length,
    }
  })
  const fMax = Math.max(1, ...forecast.map((f) => f.n))

  // Units
  const units = new Map<string, { total: number; strong: number }>()
  words.forEach((w) => {
    const u = w.unit || 'No unit'
    const e = units.get(u) ?? { total: 0, strong: 0 }
    e.total++
    if (['strong', 'mastered'].includes(strength(w.srs))) e.strong++
    units.set(u, e)
  })

  return (
    <div>
      <PageHeader title="Your progress" />
      <div className="space-y-4 px-4 pb-4">
        <div className="grid grid-cols-2 gap-3">
          <Tile icon={<Flame size={22} fill="currentColor" />} value={<CountUp value={streak.streak} />} label="day streak" color="var(--color-flame)" />
          <Tile icon={<Trophy size={22} />} value={<CountUp value={streak.bestStreak} />} label="best streak" color="var(--color-sun-dark)" />
          <Tile icon={<Zap size={22} fill="currentColor" />} value={<CountUp value={streak.totalXp} />} label="total XP" color="var(--color-sun-dark)" />
          <Tile icon={<span className="text-lg">🎓</span>} value={<CountUp value={counts.mastered + counts.strong} />} label="words known well" color="var(--color-grape)" />
        </div>

        <section className="card p-4">
          <h2 className="mb-3 text-xs font-black uppercase tracking-wider text-muted">Words by strength · {words.length}</h2>
          <div className="flex h-5 overflow-hidden rounded-full bg-surface-2">
            {order.map((s) =>
              counts[s] ? <motion.div key={s} {...grow('width', `${(counts[s] / Math.max(1, words.length)) * 100}%`)} style={{ background: STRENGTH_META[s].color }} /> : null,
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {order.map((s) => (
              <div key={s} className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: STRENGTH_META[s].color }} />
                <span className="flex-1 font-bold">{STRENGTH_META[s].label}</span>
                <span className="font-black">{counts[s]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 text-xs font-black uppercase tracking-wider text-muted">Activity</h2>
          <div className="flex gap-[3px] overflow-x-auto">
            {Array.from({ length: WEEKS }, (_, w) => (
              <div key={w} className="flex flex-1 flex-col gap-[3px]">
                {cells.slice(w * 7, w * 7 + 7).map((c) => (
                  <div
                    key={c.day}
                    title={`${c.day}: ${c.reviews} reviews`}
                    className={`aspect-square w-full rounded-[4px] ${c.day === today ? 'ring-2 ring-flame' : ''}`}
                    style={{ background: cellColor(c) }}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-end gap-3 text-xs font-bold text-muted">
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-[3px] bg-ice" /> freeze
            </span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-[3px] bg-brand" /> reviews
            </span>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 text-xs font-black uppercase tracking-wider text-muted">Coming up</h2>
          <div className="flex h-28 items-end gap-2">
            {forecast.map((f) => (
              <div key={f.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-black">{f.n || ''}</span>
                <motion.div className="w-full rounded-t-lg bg-sky" {...grow('height', `${(f.n / fMax) * 72 + 2}px`)} style={{ opacity: f.n ? 1 : 0.25 }} />
                <span className="text-[11px] font-bold text-muted">{f.label}</span>
              </div>
            ))}
          </div>
        </section>

        {units.size > 0 && (
          <section className="card p-4">
            <h2 className="mb-3 text-xs font-black uppercase tracking-wider text-muted">Units</h2>
            <div className="space-y-3">
              {[...units.entries()]
                .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
                .map(([u, e]) => (
                  <div key={u}>
                    <div className="mb-1 flex justify-between text-sm font-bold">
                      <span className="truncate">{u}</span>
                      <span className="text-muted">
                        {e.strong}/{e.total} strong
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-surface-2">
                      <motion.div className="h-full rounded-full bg-brand" {...grow('width', `${(e.strong / e.total) * 100}%`)} />
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
