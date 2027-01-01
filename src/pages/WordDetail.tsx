import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { db, itemLang } from '../db'
import { normalizeArabic } from '../lib/arabic'
import { newSrs, State } from '../lib/srs'
import { toast } from '../lib/toast'
import WordForm from '../components/WordForm'
import { Arabic, ConfirmDialog, Empty, PageHeader, SpeakButton, StrengthBars } from '../components/ui'

export default function WordDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const wordId = Number(id)
  // null = not found; undefined = still loading
  const word = useLiveQuery(async () => (await db.words.get(wordId)) ?? null, [wordId])
  const reviewCount = useLiveQuery(() => db.reviews.where('wordId').equals(wordId).count(), [wordId])
  const sameRoot = useLiveQuery(async () => {
    if (!word?.root) return []
    const root = normalizeArabic(word.root)
    const lang = itemLang(word)
    return (await db.words.toArray()).filter((w) => w.id !== word.id && itemLang(w) === lang && w.root && normalizeArabic(w.root) === root)
  }, [word?.id, word?.root, word?.lang])
  const [editing, setEditing] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (word === undefined) return null
  if (word === null)
    return (
      <div className="mx-auto max-w-lg">
        <PageHeader title="" back />
        <Empty emoji="🤷" title="Word not found">
          It may have been deleted.
        </Empty>
      </div>
    )

  if (editing) {
    return (
      <div className="mx-auto max-w-lg pb-10">
        <PageHeader title="Edit word" back />
        <div className="px-4">
          <WordForm
            initial={{ ...word }}
            submitLabel="Save"
            onSubmit={async (f) => {
              await db.words.update(word.id!, { ...f, key: normalizeArabic(f.arabic) })
              setEditing(false)
              toast('Saved')
            }}
          />
          <button className="btn btn-ghost mt-3 w-full" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </div>
    )
  }

  const nextReview =
    word.srs.state === State.New
      ? 'Not studied yet'
      : new Date(word.srs.due).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

  return (
    <div className="mx-auto max-w-lg pb-10">
      <PageHeader
        title=""
        back
        right={
          <button className="btn btn-ghost !px-3 !py-2" onClick={() => setEditing(true)}>
            <Pencil size={18} /> Edit
          </button>
        }
      />
      <div className="px-4">
        <div className="card p-6 text-center">
          <Arabic text={word.arabic} className="block text-6xl leading-[1.6]" />
          {word.transliteration && <div className="text-lg font-bold text-muted">{word.transliteration}</div>}
          <div className="mt-2 text-3xl font-black text-brand-dark dark:text-brand">{word.english}</div>
          <div className="mt-4 flex justify-center">
            <SpeakButton text={word.arabic} size="lg" />
          </div>
        </div>

        <div className="card mt-4 divide-y-2 divide-line">
          {[
            ['Type', word.type],
            ['Gender', word.gender === 'm' ? 'masculine' : word.gender === 'f' ? 'feminine' : ''],
            ['Plural', word.plural && <Arabic text={word.plural} className="text-2xl" />],
            ['Root', word.root && <Arabic text={word.root} className="text-2xl text-grape" harakat={false} />],
            ['Unit', word.unit],
            ['Tags', word.tags.join(', ')],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k as string} className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm font-black uppercase tracking-wider text-muted">{k}</span>
                <span className="font-bold">{v}</span>
              </div>
            ))}
        </div>

        {word.exampleAr && (
          <div className="card mt-4 p-4">
            <div className="mb-1 text-xs font-black uppercase tracking-wider text-muted">Example</div>
            <div className="flex items-start gap-2">
              <Arabic text={word.exampleAr} className="block flex-1 text-2xl" />
              <SpeakButton text={word.exampleAr} size="sm" />
            </div>
            {word.exampleEn && <div className="mt-1 text-muted">{word.exampleEn}</div>}
          </div>
        )}

        {word.notes && (
          <div className="card mt-4 p-4">
            <div className="mb-1 text-xs font-black uppercase tracking-wider text-muted">Notes</div>
            <p className="whitespace-pre-wrap">{word.notes}</p>
          </div>
        )}

        {sameRoot && sameRoot.length > 0 && (
          <div className="card mt-4 p-4">
            <div className="mb-2 text-xs font-black uppercase tracking-wider text-muted">Same root</div>
            <div className="flex flex-wrap gap-2">
              {sameRoot.map((w) => (
                <button key={w.id} onClick={() => navigate(`/words/${w.id}`, { replace: true })} className="rounded-xl bg-grape/12 px-3 py-1 text-left">
                  <Arabic text={w.arabic} className="text-xl" /> <span className="text-sm font-bold text-muted">{w.english}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="card mt-4 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-muted">Progress</span>
            <StrengthBars srs={word.srs} showLabel />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-xl font-black">{reviewCount ?? 0}</div>
              <div className="text-xs font-bold text-muted">reviews</div>
            </div>
            <div>
              <div className="text-xl font-black">{word.srs.lapses}</div>
              <div className="text-xs font-bold text-muted">forgotten</div>
            </div>
            <div>
              <div className="text-xl font-black">{word.srs.state === State.New ? '—' : `${Math.round(word.srs.stability)}d`}</div>
              <div className="text-xs font-bold text-muted">memory</div>
            </div>
          </div>
          <div className="mt-3 text-center text-sm font-bold text-muted">Next review: {nextReview}</div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            className="btn btn-ghost"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw size={18} /> Reset
          </button>
          <button className="btn btn-coral" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={18} /> Delete
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title={`Start “${word.english}” again?`}
        message="Its progress will be cleared and it’ll come back as a new word."
        confirmLabel="Reset"
        danger={false}
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          const srs = newSrs()
          await db.words.update(word.id!, { srs, due: srs.due })
          setConfirmReset(false)
          toast('Progress reset')
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete “${word.english}”?`}
        message="This will permanently remove this word and its review history. This can’t be undone."
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setDeleting(true)
          try {
            await db.transaction('rw', db.words, db.reviews, async () => {
              await db.reviews.where('wordId').equals(word.id!).delete()
              await db.words.delete(word.id!)
            })
            toast(`Deleted “${word.english}”`)
            navigate(-1)
          } finally {
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
