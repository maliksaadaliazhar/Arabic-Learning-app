import { useLiveQuery } from 'dexie-react-hooks'
import { Layers, Pin, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { db, itemLang, NOTE_CATEGORIES, type Note, type NoteCategory } from '../db'
import { useSettings } from '../hooks'
import { CATEGORY_COLOR, CATEGORY_EMOJI, matchesSearch, preview, saveNote, sortNotes } from '../lib/notes'
import { RichText } from '../components/RichText'
import { Chip, Empty, PageHeader } from '../components/ui'

export function CategoryTag({ c }: { c: NoteCategory }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-black"
      style={{ color: CATEGORY_COLOR[c], background: `color-mix(in srgb, ${CATEGORY_COLOR[c]} 14%, transparent)` }}
    >
      {CATEGORY_EMOJI[c]} {c}
    </span>
  )
}

export default function Notes() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'quick' ? 'quick' : 'notes'
  const [category, setCategory] = useState<NoteCategory | ''>('')
  const [q, setQ] = useState('')

  const { language } = useSettings()
  const notes = useLiveQuery(() => db.notes.filter((n) => itemLang(n) === language).toArray(), [language])
  const cardCounts = useLiveQuery(async () => {
    const m = new Map<number, number>()
    await db.words.each((w) => {
      if (w.noteId != null && itemLang(w) === language) m.set(w.noteId, (m.get(w.noteId) ?? 0) + 1)
    })
    return m
  }, [language])

  const list = useMemo(() => {
    if (!notes) return []
    return sortNotes(
      notes.filter((n) => (tab === 'quick' ? n.kind === 'quick' : n.kind === 'note') && (!category || n.category === category) && matchesSearch(n, q)),
    )
  }, [notes, tab, category, q])

  if (!notes) return null
  const counts = { notes: notes.filter((n) => n.kind === 'note').length, quick: notes.filter((n) => n.kind === 'quick').length }

  return (
    <div>
      <PageHeader title="Notes" />
      <div className="px-4">
        <div className="mb-3 grid grid-cols-2 rounded-2xl bg-surface-2 p-1">
          {(
            [
              ['notes', `Notes · ${counts.notes}`],
              ['quick', `Quick notes · ${counts.quick}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setParams(k === 'quick' ? { tab: 'quick' } : {}, { replace: true })}
              className={`rounded-xl py-2.5 text-sm font-black uppercase tracking-wide transition-colors ${tab === k ? 'bg-surface text-sky shadow' : 'text-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={20} />
          <input className="input !pl-10" placeholder="Search your notes…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          <Chip active={!category} onClick={() => setCategory('')}>
            All
          </Chip>
          {NOTE_CATEGORIES.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {CATEGORY_EMOJI[c]} {c}
            </Chip>
          ))}
        </div>

        {tab === 'quick' ? (
          <QuickNotes list={list} defaultCategory={category || 'Other'} filtered={!!q || !!category} />
        ) : (
          <>
            <ul className="mt-3 space-y-3 pb-24">
              {list.map((n) => (
                <li key={n.id}>
                  <Link to={`/notes/${n.id}`} className="card block p-4 active:bg-surface-2">
                    <div className="flex items-start gap-2">
                      <h2 className="flex-1 text-lg leading-snug font-black" dir="auto">
                        {n.title || 'Untitled'}
                      </h2>
                      {n.pinned && <Pin size={18} className="mt-1 shrink-0 fill-sun text-sun-dark" />}
                    </div>
                    {n.body && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted" dir="auto">
                        {preview(n.body)}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-2 text-xs font-bold text-muted">
                      <CategoryTag c={n.category} />
                      {!!cardCounts?.get(n.id!) && (
                        <span className="inline-flex items-center gap-1 text-grape">
                          <Layers size={14} /> {cardCounts.get(n.id!)}
                        </span>
                      )}
                      <span className="ml-auto">{new Date(n.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {list.length === 0 &&
              (q || category ? (
                <p className="py-8 text-center text-muted">No matching notes.</p>
              ) : (
                <Empty emoji="🗒️" title="Your Arabic notebook">
                  Write down rules and tips as you learn them — in English, Roman Urdu or Arabic. For example:
                  <span className="mt-2 block rounded-xl bg-surface-2 p-3 text-left text-ink">
                    <b>Saying “my”</b>
                    <br />- Add “ee” at the end: kitaab → kitaabi (my book)
                  </span>
                </Empty>
              ))}
            <button
              onClick={() => navigate(`/notes/new${category ? `?category=${category}` : ''}`)}
              className="btn btn-brand fixed right-4 bottom-24 z-20 !rounded-full !px-5 !py-4 shadow-lg"
              style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
            >
              <Plus size={22} strokeWidth={3} /> New note
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function QuickNotes({ list, defaultCategory, filtered }: { list: Note[]; defaultCategory: NoteCategory; filtered: boolean }) {
  const [text, setText] = useState('')
  const [cat, setCat] = useState<NoteCategory>(defaultCategory)
  const [showCats, setShowCats] = useState(false)

  const add = async () => {
    const body = text.trim()
    if (!body) return
    await saveNote({ kind: 'quick', title: '', body, category: cat, pinned: false })
    setText('')
  }

  return (
    <div className="pb-6">
      <div className="card mt-3 p-3">
        <textarea
          className="input min-h-14 resize-none"
          dir="auto"
          rows={2}
          placeholder="Quick tip… e.g. ـي at the end = “my”"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              add()
            }
          }}
        />
        <div className="mt-2 flex items-center gap-2">
          <button type="button" onClick={() => setShowCats((s) => !s)} className="shrink-0">
            <CategoryTag c={cat} />
          </button>
          <span className="flex-1" />
          <button className="btn btn-brand !px-4 !py-2" disabled={!text.trim()} onClick={add}>
            <Plus size={18} strokeWidth={3} /> Add
          </button>
        </div>
        {showCats && (
          <div className="mt-2 flex flex-wrap gap-2">
            {NOTE_CATEGORIES.map((c) => (
              <Chip
                key={c}
                active={c === cat}
                onClick={() => {
                  setCat(c)
                  setShowCats(false)
                }}
              >
                {CATEGORY_EMOJI[c]} {c}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <ul className="mt-3 space-y-2">
        {list.map((n) => (
          <li key={n.id}>
            <Link to={`/notes/${n.id}`} className="card flex items-start gap-3 px-4 py-3 active:bg-surface-2">
              <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CATEGORY_COLOR[n.category] }} />
              <RichText text={n.body} className="min-w-0 flex-1" />
              {n.pinned && <Pin size={16} className="mt-1 shrink-0 fill-sun text-sun-dark" />}
            </Link>
          </li>
        ))}
      </ul>
      {list.length === 0 && (
        <p className="py-8 text-center text-muted">{filtered ? 'No matching quick notes.' : 'Jot down short tips here — one line each. Press Enter to add.'}</p>
      )}
    </div>
  )
}
