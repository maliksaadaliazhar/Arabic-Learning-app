import { useLiveQuery } from 'dexie-react-hooks'
import { Dumbbell, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { db, isNoteCard } from '../db'
import { hasArabic, normalizeArabic, normalizeLatin } from '../lib/arabic'
import { getTrickyWords, loadRecentRatings, weakness } from '../lib/weakness'
import { Arabic, Chip, Empty, PageHeader, StrengthBars } from '../components/ui'

type Sort = 'newest' | 'hardest' | 'az'

export default function Words() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('newest')
  const unit = params.get('unit') ?? ''
  const trickyOnly = params.get('filter') === 'tricky'
  const trickyIds = useLiveQuery(async () => new Set((await getTrickyWords()).map((w) => w.id)), [])
  const ratings = useLiveQuery(() => loadRecentRatings(), [])
  const words = useLiveQuery(() => db.words.filter((w) => !isNoteCard(w)).toArray(), [])

  const units = useMemo(() => {
    const counts = new Map<string, number>()
    words?.forEach((w) => w.unit && counts.set(w.unit, (counts.get(w.unit) ?? 0) + 1))
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
  }, [words])

  const filtered = useMemo(() => {
    if (!words) return []
    let list = unit ? words.filter((w) => w.unit === unit) : words
    if (trickyOnly) list = list.filter((w) => trickyIds?.has(w.id))
    const query = q.trim()
    if (query) {
      if (hasArabic(query)) {
        const nq = normalizeArabic(query)
        list = list.filter((w) => w.key.includes(nq) || normalizeArabic(w.root).includes(nq))
      } else {
        const nq = normalizeLatin(query)
        list = list.filter(
          (w) =>
            normalizeLatin(w.english).includes(nq) ||
            normalizeLatin(w.transliteration).includes(nq) ||
            w.tags.some((t) => t.includes(nq)),
        )
      }
    }
    const sorted = [...list]
    if (sort === 'newest') sorted.sort((a, b) => b.createdAt - a.createdAt)
    else if (sort === 'az') sorted.sort((a, b) => a.english.localeCompare(b.english))
    else sorted.sort((a, b) => weakness(b, ratings?.get(b.id!)) - weakness(a, ratings?.get(a.id!)))
    return sorted
  }, [words, unit, q, sort, trickyOnly, trickyIds, ratings])

  if (!words) return null

  return (
    <div>
      <PageHeader
        title={`My words (${words.length})`}
        right={
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-xl border-2 border-line bg-surface px-2 py-1.5 text-sm font-bold"
            aria-label="Sort"
          >
            <option value="newest">Newest</option>
            <option value="hardest">Hardest</option>
            <option value="az">A–Z</option>
          </select>
        }
      />
      {words.length === 0 ? (
        <Empty emoji="📚" title="No words yet">
          <button className="btn btn-brand mt-4" onClick={() => navigate('/add')}>
            Add words
          </button>
        </Empty>
      ) : (
        <div className="px-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={20} />
            <input className="input !pl-10" placeholder="Search Arabic, English, tag…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>

          {(units.length > 0 || !!trickyIds?.size) && (
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              <Chip active={!unit && !trickyOnly} onClick={() => setParams({})}>
                All
              </Chip>
              {!!trickyIds?.size && (
                <Chip active={trickyOnly} onClick={() => setParams({ filter: 'tricky' })}>
                  ⚠️ Tricky · {trickyIds.size}
                </Chip>
              )}
              {units.map(([u, n]) => (
                <Chip key={u} active={unit === u} onClick={() => setParams({ unit: u })}>
                  {u} · {n}
                </Chip>
              ))}
            </div>
          )}

          {trickyOnly && (
            <button className="btn btn-coral mt-3 w-full" onClick={() => navigate('/review?mode=practice&focus=tricky')}>
              <Dumbbell size={20} /> Practise tricky words
            </button>
          )}

          {unit && (
            <button className="btn btn-sky mt-3 w-full" onClick={() => navigate(`/review?mode=practice&unit=${encodeURIComponent(unit)}`)}>
              <Dumbbell size={20} /> Practise this unit
            </button>
          )}

          <ul className="mt-3 space-y-2 pb-4">
            {filtered.map((w) => (
              <li key={w.id}>
                <Link to={`/words/${w.id}`} className="card flex items-center gap-3 px-4 py-2.5 active:bg-surface-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-black">{w.english}</div>
                    <div className="truncate text-sm text-muted">{w.transliteration || w.unit}</div>
                  </div>
                  <Arabic text={w.arabic} className="text-2xl" />
                  <StrengthBars srs={w.srs} />
                </Link>
              </li>
            ))}
            {filtered.length === 0 && <li className="py-8 text-center text-muted">No matching words.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
