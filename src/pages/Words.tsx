import { useLiveQuery } from 'dexie-react-hooks'
import { Dumbbell, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { db, isNoteCard, itemLang } from '../db'
import { useScrollMemory, useSettings } from '../hooks'
import { hasArabic, normalizeArabic, normalizeLatin } from '../lib/arabic'
import { getLanguageMeta } from '../lib/language'
import { getTrickyWords, loadRecentRatings, weakness } from '../lib/weakness'
import { Arabic, Chip, ConfirmDialog, Empty, PageHeader, StrengthBars } from '../components/ui'

type Sort = 'newest' | 'hardest' | 'az'

export default function Words() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  // Search, sort and filters live in the URL, so they're still there when you come back from a word.
  const [q, setQ] = useState(params.get('q') ?? '')
  const sort = (params.get('sort') as Sort | null) ?? 'newest'
  const update = (patch: Record<string, string>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v)
          else next.delete(k)
        }
        return next
      },
      { replace: true },
    )
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { language } = useSettings()
  const langMeta = getLanguageMeta(language)
  const unit = params.get('unit') ?? ''
  const trickyOnly = params.get('filter') === 'tricky'
  const trickyIds = useLiveQuery(async () => new Set((await getTrickyWords(language)).map((w) => w.id)), [language])
  const ratings = useLiveQuery(() => loadRecentRatings(), [])
  const words = useLiveQuery(() => db.words.filter((w) => !isNoteCard(w) && itemLang(w) === language).toArray(), [language])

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

  useScrollMemory(!!words)

  if (!words) return null

  return (
    <div>
      <PageHeader
        title={`My words (${words.length})`}
        right={
          <select
            value={sort}
            onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}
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
            <input className="input !pl-10" placeholder={`Search ${langMeta.name}, English, tag…`} value={q} onChange={(e) => {
                setQ(e.target.value)
                update({ q: e.target.value })
              }} />
          </div>

          {(units.length > 0 || !!trickyIds?.size) && (
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              <Chip active={!unit && !trickyOnly} onClick={() => update({ unit: '', filter: '' })}>
                All
              </Chip>
              {!!trickyIds?.size && (
                <Chip active={trickyOnly} onClick={() => update({ filter: 'tricky', unit: '' })}>
                  ⚠️ Tricky · {trickyIds.size}
                </Chip>
              )}
              {units.map(([u, n]) => (
                <Chip key={u} active={unit === u} onClick={() => update({ unit: u, filter: '' })}>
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
            <div className="mt-3 flex gap-2">
              <button className="btn btn-sky flex-1" onClick={() => navigate(`/review?mode=practice&unit=${encodeURIComponent(unit)}`)}>
                <Dumbbell size={20} /> Practise this unit
              </button>
              <button
                type="button"
                className="btn btn-coral shrink-0 !px-3.5"
                aria-label={`Delete unit ${unit}`}
                title="Delete unit"
                onClick={() => setConfirmDeleteUnit(true)}
              >
                <Trash2 size={20} />
              </button>
            </div>
          )}

          <ConfirmDialog
            open={confirmDeleteUnit && !!unit}
            title={`Delete “${unit}”?`}
            message={
              <>
                This will permanently remove all{' '}
                <strong className="text-ink">
                  {words.filter((w) => w.unit === unit).length} word{words.filter((w) => w.unit === unit).length === 1 ? '' : 's'}
                </strong>{' '}
                in this unit and their review history. This can’t be undone.
              </>
            }
            confirmLabel="Delete unit"
            busy={deleting}
            onCancel={() => setConfirmDeleteUnit(false)}
            onConfirm={async () => {
              const unitWords = words.filter((w) => w.unit === unit)
              if (!unitWords.length) {
                setConfirmDeleteUnit(false)
                return
              }
              setDeleting(true)
              try {
                const ids = unitWords.map((w) => w.id!).filter((id): id is number => id != null)
                await db.transaction('rw', db.words, db.reviews, async () => {
                  await db.reviews.where('wordId').anyOf(ids).delete()
                  await db.words.bulkDelete(ids)
                })
                setConfirmDeleteUnit(false)
                update({ unit: '' })
              } finally {
                setDeleting(false)
              }
            }}
          />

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
