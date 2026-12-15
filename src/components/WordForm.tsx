import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { db, itemLang } from '../db'
import { useSettings } from '../hooks'
import type { ImportCandidate } from '../lib/importer'
import { getLanguageMeta } from '../lib/language'

export type WordFields = ImportCandidate & { notes: string }

export const EMPTY_FIELDS: WordFields = {
  arabic: '',
  transliteration: '',
  english: '',
  type: '',
  gender: '',
  plural: '',
  root: '',
  exampleAr: '',
  exampleEn: '',
  unit: '',
  tags: [],
  notes: '',
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-black uppercase tracking-wider text-muted">{label}</span>
      {children}
    </label>
  )
}

export default function WordForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial: WordFields
  submitLabel: string
  onSubmit: (f: WordFields) => Promise<void> | void
}) {
  const { language } = useSettings()
  const meta = getLanguageMeta(language)
  const [f, setF] = useState<WordFields>(initial)
  const [tags, setTags] = useState(initial.tags.join(', '))
  const [saving, setSaving] = useState(false)
  const units = useLiveQuery(
    async () => [...new Set((await db.words.filter((w) => itemLang(w) === language).toArray()).map((w) => w.unit))].filter(Boolean),
    [language],
  )
  const set = (k: keyof WordFields) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  const ar = 'input font-arabic !text-2xl !py-1.5 text-right'

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
          await onSubmit({
            ...f,
            arabic: f.arabic.trim(),
            english: f.english.trim(),
            tags: tags
              .split(',')
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean),
          })
        } finally {
          setSaving(false)
        }
      }}
    >
      <Field label={meta.hasHarakat ? `${meta.name} (with harakat) *` : `${meta.name} *`}>
        <input className={ar} dir="rtl" lang={meta.htmlLang} required value={f.arabic} onChange={set('arabic')} placeholder={meta.sampleWord} />
      </Field>
      <Field label="English meaning *">
        <input className="input" required value={f.english} onChange={set('english')} placeholder={meta.sampleEnglish} />
      </Field>
      <Field label="Transliteration">
        <input className="input" value={f.transliteration} onChange={set('transliteration')} placeholder={meta.sampleTranslit} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type">
          <select className="input" value={f.type} onChange={set('type')}>
            <option value="">—</option>
            {['noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Gender">
          <select className="input" value={f.gender} onChange={set('gender')}>
            <option value="">—</option>
            <option value="m">masculine</option>
            <option value="f">feminine</option>
          </select>
        </Field>
      </div>
      <div className={meta.hasRoot ? 'grid grid-cols-2 gap-3' : ''}>
        <Field label="Plural">
          <input className={ar} dir="rtl" lang={meta.htmlLang} value={f.plural} onChange={set('plural')} />
        </Field>
        {meta.hasRoot && (
          <Field label="Root">
            <input className={ar} dir="rtl" lang={meta.htmlLang} value={f.root} onChange={set('root')} placeholder="ك ت ب" />
          </Field>
        )}
      </div>
      <Field label={`Example (${meta.name})`}>
        <input className={ar} dir="rtl" lang={meta.htmlLang} value={f.exampleAr} onChange={set('exampleAr')} />
      </Field>
      <Field label="Example (English)">
        <input className="input" value={f.exampleEn} onChange={set('exampleEn')} />
      </Field>
      <Field label="Unit / lesson">
        <input className="input" list="unit-list" value={f.unit} onChange={set('unit')} placeholder="Unit 3 – Food" />
        <datalist id="unit-list">{units?.map((u) => <option key={u} value={u} />)}</datalist>
      </Field>
      <Field label="Tags (comma separated)">
        <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="food, home" />
      </Field>
      <Field label="Notes">
        <textarea className="input min-h-20" value={f.notes} onChange={set('notes')} />
      </Field>
      <button className="btn btn-brand w-full" disabled={saving || !f.arabic.trim() || !f.english.trim()}>
        {submitLabel}
      </button>
    </form>
  )
}
