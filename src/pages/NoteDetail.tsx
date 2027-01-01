import { useLiveQuery } from 'dexie-react-hooks'
import { Bold, Heading, Layers, List, ListOrdered, Pencil, Pin, Plus, Trash2 } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { db, NOTE_CATEGORIES, type Note, type NoteCategory, type Word } from '../db'
import { addNoteCard, CATEGORY_EMOJI, deleteNote, deleteNoteCard, noteCards, saveNote, updateNoteCard } from '../lib/notes'
import { RichText } from '../components/RichText'
import { toast } from '../lib/toast'
import { Chip, ConfirmDialog, Empty, PageHeader, StrengthBars } from '../components/ui'
import { CategoryTag } from './Notes'

export default function NoteDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const isNew = id === 'new'
  const noteId = Number(id)
  const note = useLiveQuery(async () => (isNew ? null : ((await db.notes.get(noteId)) ?? null)), [noteId, isNew])
  const [editing, setEditing] = useState(isNew)

  if (isNew) {
    const cat = params.get('category') as NoteCategory | null
    const kind = params.get('kind') === 'quick' ? 'quick' : 'note'
    return (
      <NoteEditor
        initial={{ kind, title: '', body: '', category: cat && NOTE_CATEGORIES.includes(cat) ? cat : 'Grammar', pinned: false }}
        onDone={() => setEditing(false)}
      />
    )
  }
  if (note === undefined) return null
  if (note === null)
    return (
      <div className="mx-auto max-w-lg">
        <PageHeader title="" back />
        <Empty emoji="🤷" title="Note not found">
          It may have been deleted.
        </Empty>
      </div>
    )
  if (editing) return <NoteEditor initial={note} onDone={() => setEditing(false)} />
  return <NoteView note={note} onEdit={() => setEditing(true)} />
}

/* ------------------------------------ View ------------------------------------ */

function NoteView({ note, onEdit }: { note: Note; onEdit: () => void }) {
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const cardCount = useLiveQuery(async () => (await noteCards(note.id!)).length, [note.id]) ?? 0
  return (
    <div className="mx-auto max-w-lg pb-10">
      <PageHeader
        title=""
        back
        right={
          <div className="flex gap-2">
            <button
              className={`btn btn-ghost !px-3 !py-2 ${note.pinned ? '!text-sun-dark' : ''}`}
              onClick={() => saveNote({ ...note, pinned: !note.pinned })}
              aria-label={note.pinned ? 'Unpin' : 'Pin'}
            >
              <Pin size={18} className={note.pinned ? 'fill-sun' : ''} />
            </button>
            <button className="btn btn-ghost !px-3 !py-2" onClick={onEdit}>
              <Pencil size={18} /> Edit
            </button>
          </div>
        }
      />
      <div className="px-4">
        <div className="card p-5">
          <div className="mb-2 flex items-center gap-2">
            <CategoryTag c={note.category} />
            <span className="text-xs font-bold text-muted">
              {note.kind === 'quick' ? 'Quick note · ' : ''}
              {new Date(note.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
          {note.title && (
            <h1 className="mb-2 text-2xl leading-tight font-black" dir="auto">
              {note.title}
            </h1>
          )}
          {note.body ? <RichText text={note.body} className="text-[17px]" /> : <p className="text-muted">No text yet.</p>}
        </div>

        <NoteCards note={note} />

        <button
          className="btn btn-ghost mt-6 w-full !text-coral"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 size={18} /> Delete note
        </button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this note?"
        message={cardCount ? `Its ${cardCount} flashcard${cardCount === 1 ? '' : 's'} will go too. This can’t be undone.` : 'This can’t be undone.'}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteNote(note.id!)
          toast('Note deleted')
          navigate(-1)
        }}
      />
    </div>
  )
}

/* --------------------------------- Flashcards --------------------------------- */

function NoteCards({ note }: { note: Note }) {
  const cards = useLiveQuery(() => noteCards(note.id!), [note.id])
  const [form, setForm] = useState<{ id?: number; front: string; back: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const startNew = () => setForm({ front: note.title || '', back: '' })
  const startEdit = (c: Word) => setForm({ id: c.id, front: c.english, back: c.arabic })

  return (
    <section className="card mt-4 p-4">
      <div className="mb-1 flex items-center gap-2">
        <Layers size={18} className="text-grape" />
        <h2 className="flex-1 text-xs font-black uppercase tracking-wider text-muted">Flashcards from this note</h2>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this flashcard?"
        message="The note stays. This can’t be undone."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (form?.id) await deleteNoteCard(form.id)
          setConfirmDelete(false)
          setForm(null)
        }}
      />
      <p className="mb-3 text-sm text-muted">Cards show up in your daily reviews, so you won’t forget the rule.</p>

      {cards?.map((c) => (
        <button key={c.id} onClick={() => startEdit(c)} className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-surface-2 p-3 text-left">
          <div className="min-w-0 flex-1">
            <RichText text={c.english} className="font-black" />
            <RichText text={c.arabic} className="text-sm text-muted" />
          </div>
          <StrengthBars srs={c.srs} />
        </button>
      ))}

      {form ? (
        <form
          className="space-y-2 rounded-2xl border-2 border-grape/40 p-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!form.front.trim() || !form.back.trim()) return
            if (form.id) await updateNoteCard(form.id, form.front, form.back)
            else await addNoteCard(note, form.front, form.back)
            setForm(null)
          }}
        >
          <label className="block">
            <span className="mb-1 block text-xs font-black uppercase tracking-wider text-muted">Front (question)</span>
            <textarea
              className="input min-h-16"
              dir="auto"
              required
              value={form.front}
              onChange={(e) => setForm({ ...form, front: e.target.value })}
              placeholder="How do I say “my book”?"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-black uppercase tracking-wider text-muted">Back (answer)</span>
            <textarea
              className="input min-h-16"
              dir="auto"
              required
              value={form.back}
              onChange={(e) => setForm({ ...form, back: e.target.value })}
              placeholder="كِتَابِي — add ـي (ee) at the end"
            />
          </label>
          <div className="flex gap-2">
            {form.id && (
              <button
                type="button"
                className="btn btn-ghost !px-3 !text-coral"
                aria-label="Delete card"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={18} />
              </button>
            )}
            <button type="button" className="btn btn-ghost flex-1" onClick={() => setForm(null)}>
              Cancel
            </button>
            <button className="btn btn-brand flex-1" disabled={!form.front.trim() || !form.back.trim()}>
              {form.id ? 'Save' : 'Add card'}
            </button>
          </div>
        </form>
      ) : (
        <button className="btn btn-ghost w-full !text-grape" onClick={startNew}>
          <Plus size={18} strokeWidth={3} /> Make a flashcard
        </button>
      )}
    </section>
  )
}

/* ----------------------------------- Editor ----------------------------------- */

type Draft = Omit<Note, 'id' | 'createdAt' | 'updatedAt'> & { id?: number }

type Tool = 'bullet' | 'numbered' | 'heading' | 'bold'
const TOOLS: { icon: typeof List; label: string; action: Tool }[] = [
  { icon: List, label: 'Bullet list', action: 'bullet' },
  { icon: ListOrdered, label: 'Numbered list', action: 'numbered' },
  { icon: Heading, label: 'Heading', action: 'heading' },
  { icon: Bold, label: 'Bold', action: 'bold' },
]

function NoteEditor({ initial, onDone }: { initial: Draft; onDone: () => void }) {
  const navigate = useNavigate()
  const [d, setD] = useState<Draft>(initial)
  const ta = useRef<HTMLTextAreaElement>(null)
  const isQuick = d.kind === 'quick'
  const canSave = isQuick ? !!d.body.trim() : !!(d.title.trim() || d.body.trim())

  /** Edit the textarea text and keep the cursor where it belongs. */
  const apply = (fn: (text: string, start: number, end: number) => { text: string; start: number; end: number }) => {
    const el = ta.current
    if (!el) return
    const r = fn(d.body, el.selectionStart, el.selectionEnd)
    setD((p) => ({ ...p, body: r.text }))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(r.start, r.end)
    })
  }

  const prefixLines = (prefix: (i: number) => string, pattern: RegExp) =>
    apply((text, start, end) => {
      const lineStart = text.lastIndexOf('\n', start - 1) + 1
      const lineEndIdx = text.indexOf('\n', end)
      const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx
      const lines = text.slice(lineStart, lineEnd).split('\n')
      const allHave = lines.every((l) => pattern.test(l))
      const next = lines.map((l, i) => (allHave ? l.replace(pattern, '') : prefix(i) + l.replace(pattern, ''))).join('\n')
      const out = text.slice(0, lineStart) + next + text.slice(lineEnd)
      const pos = lineStart + next.length
      return { text: out, start: pos, end: pos }
    })

  const wrapBold = () =>
    apply((text, start, end) => {
      const sel = text.slice(start, end) || 'bold'
      const out = `${text.slice(0, start)}**${sel}**${text.slice(end)}`
      return { text: out, start: start + 2, end: start + 2 + sel.length }
    })

  const runTool = (action: Tool) => {
    if (action === 'bullet') prefixLines(() => '- ', /^\s*[-*•]\s+/)
    else if (action === 'numbered') prefixLines((i) => `${i + 1}. `, /^\s*\d+[.)]\s+/)
    else if (action === 'heading') prefixLines(() => '# ', /^\s*#{1,3}\s+/)
    else wrapBold()
  }

  /** Pressing Enter on a bullet line continues the list. */
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return
    const el = e.currentTarget
    const text = d.body
    const pos = el.selectionStart
    const lineStart = text.lastIndexOf('\n', pos - 1) + 1
    const line = text.slice(lineStart, pos)
    const m = line.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/)
    if (!m) return
    e.preventDefault()
    if (!m[3].trim()) {
      // Empty bullet → end the list.
      apply((t) => ({ text: t.slice(0, lineStart) + t.slice(pos), start: lineStart, end: lineStart }))
      return
    }
    const marker = /\d/.test(m[2]) ? `${parseInt(m[2]) + 1}${m[2].slice(-1)}` : m[2]
    const insert = `\n${m[1]}${marker} `
    apply((t) => ({ text: t.slice(0, pos) + insert + t.slice(el.selectionEnd), start: pos + insert.length, end: pos + insert.length }))
  }

  const save = async () => {
    if (!canSave) return
    const id = await saveNote({ ...d, title: d.title.trim(), body: d.body.trim() })
    if (!d.id) navigate(`/notes/${id}`, { replace: true })
    onDone()
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <PageHeader
        title={d.id ? 'Edit note' : isQuick ? 'New quick note' : 'New note'}
        back
        right={
          <button className="btn btn-brand !px-4 !py-2" disabled={!canSave} onClick={save}>
            Save
          </button>
        }
      />
      <div className="flex flex-1 flex-col px-4 pb-4">
        {!isQuick && (
          <input
            className="w-full bg-transparent py-2 text-2xl font-black outline-none placeholder:text-muted/60"
            dir="auto"
            placeholder="Title, e.g. Saying “my”"
            value={d.title}
            onChange={(e) => setD({ ...d, title: e.target.value })}
            autoFocus={!d.id}
          />
        )}
        <div className="no-scrollbar -mx-4 my-2 flex gap-2 overflow-x-auto px-4">
          {NOTE_CATEGORIES.map((c) => (
            <Chip key={c} active={d.category === c} onClick={() => setD({ ...d, category: c })}>
              {CATEGORY_EMOJI[c]} {c}
            </Chip>
          ))}
        </div>

        <div className="mt-1 flex gap-1 rounded-t-2xl border-2 border-b-0 border-line bg-surface-2 p-1">
          {TOOLS.map(({ icon: Icon, label, action }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              title={label}
              onMouseDown={(e) => e.preventDefault()} // keep the textarea selection
              onClick={() => runTool(action)}
              className="grid h-10 w-11 place-items-center rounded-xl text-muted active:bg-surface"
            >
              <Icon size={20} strokeWidth={2.6} />
            </button>
          ))}
        </div>
        <textarea
          ref={ta}
          className="input min-h-[45dvh] flex-1 !rounded-t-none !text-[17px] leading-relaxed"
          dir="auto"
          placeholder={'Write anything — English, Roman Urdu or Arabic.\n\n- Add “ee” (ـي) at the end for “my”\n- kitaab → kitaabi = كِتَابِي (my book)'}
          value={d.body}
          onChange={(e) => setD({ ...d, body: e.target.value })}
          onKeyDown={onKeyDown}
          autoFocus={!!d.id || isQuick}
        />
        <p className="mt-2 text-xs text-muted">Tip: start a line with “- ” for bullets. Arabic is shown right-to-left automatically.</p>

        {d.body.trim() && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-black text-sky">Preview</summary>
            <div className="card mt-2 p-4">
              <RichText text={d.body} />
            </div>
          </details>
        )}

        {d.id && (
          <button className="btn btn-ghost mt-4" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
