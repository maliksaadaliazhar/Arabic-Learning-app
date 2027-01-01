import { Check, ClipboardPaste, Copy, ExternalLink, FileUp, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { db, itemLang } from '../db'
import { useSettings } from '../hooks'
import { buildAiPrompt, candidateToWord, commitImport, parseImport, type ParsedRow } from '../lib/importer'
import { normalizeArabic, normalizeLatin } from '../lib/arabic'
import WordForm, { EMPTY_FIELDS } from '../components/WordForm'
import { Arabic, PageHeader } from '../components/ui'
import { WordPacks } from '../components/WordPacks'

/** State that survives switching to the AI app and back (Android may reload the page). */
function useDraft(key: string, initial = '') {
  const [v, setV] = useState(() => localStorage.getItem(`draft:${key}`) ?? initial)
  useEffect(() => {
    if (v) localStorage.setItem(`draft:${key}`, v)
    else localStorage.removeItem(`draft:${key}`)
  }, [key, v])
  return [v, setV] as const
}

export default function Add() {
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'packs' | 'ai' | 'one'>(params.get('tab') === 'packs' ? 'packs' : 'ai')
  return (
    <div>
      <PageHeader title="Add words" />
      <div className="px-4">
        <div className="mb-4 grid grid-cols-3 rounded-2xl bg-surface-2 p-1">
          {(
            [
              ['packs', 'Packs'],
              ['ai', 'AI import'],
              ['one', 'Add one'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-xl py-2.5 text-sm font-black uppercase tracking-wide transition-colors ${tab === k ? 'bg-surface text-sky shadow' : 'text-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'packs' ? <WordPacks /> : tab === 'ai' ? <AiImport /> : <AddOne />}
      </div>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="card mb-4 p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-sky text-sm font-black text-white">{n}</span>
        <h2 className="text-lg font-black">{title}</h2>
      </div>
      {children}
    </section>
  )
}

function AiImport() {
  const { language } = useSettings()
  const navigate = useNavigate()
  const [unit, setUnit] = useDraft('unit')
  const [list, setList] = useDraft('list')
  const [json, setJson] = useDraft('json')
  const [copied, setCopied] = useState(false)
  const [rows, setRows] = useState<ParsedRow[] | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ added: number; updated: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const copyPrompt = async () => {
    const text = buildAiPrompt(unit, list, language)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Fallback for browsers that block the async clipboard API.
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const check = async (text = json) => {
    setError('')
    setRows(null)
    try {
      const r = await parseImport(text, unit, language)
      setRows(r.rows)
      setErrors(r.errors)
      if (!r.rows.length) setError('No usable words found in that JSON.')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText()
      setJson(t)
      check(t)
    } catch {
      setError('Couldn’t read the clipboard — long-press the box below and choose Paste.')
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    const t = await file.text()
    setJson(t)
    check(t)
  }

  const commit = async () => {
    if (!rows) return
    const r = await commitImport(rows, language)
    setResult(r)
    setRows(null)
    setJson('')
    setList('')
  }

  if (result) {
    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card p-6 text-center">
        <div className="text-6xl">🎉</div>
        <h2 className="mt-2 text-2xl font-black">
          {result.added} word{result.added === 1 ? '' : 's'} added!
        </h2>
        {result.updated > 0 && <p className="text-muted">{result.updated} existing words updated.</p>}
        <p className="mt-1 text-muted">New words appear in your reviews (up to your daily new-card limit).</p>
        <button className="btn btn-brand mt-5 w-full" onClick={() => navigate('/review')}>
          Start review
        </button>
        <button
          className="btn btn-ghost mt-3 w-full"
          onClick={() => {
            setResult(null)
            setUnit('')
          }}
        >
          Import more
        </button>
      </motion.div>
    )
  }

  const selected = rows?.filter((r) => r.include).length ?? 0

  return (
    <div className="pb-4">
      <Step n={1} title="Tell the AI your words">
        <input className="input mb-2" placeholder="Unit / lesson name (e.g. Unit 4 – Family)" value={unit} onChange={(e) => setUnit(e.target.value)} />
        <textarea
          className="input min-h-28"
          placeholder={'Words in Arabic or English, one per line\nكتاب\nteacher\nبيت'}
          value={list}
          onChange={(e) => setList(e.target.value)}
        />
        <button className={`btn mt-3 w-full ${copied ? 'btn-brand' : 'btn-sky'}`} onClick={copyPrompt}>
          {copied ? <Check size={20} /> : <Copy size={20} />} {copied ? 'Prompt copied!' : 'Copy AI prompt'}
        </button>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a className="btn btn-ghost !text-sm" href="https://chatgpt.com/" target="_blank" rel="noreferrer">
            ChatGPT <ExternalLink size={16} />
          </a>
          <a className="btn btn-ghost !text-sm" href="https://gemini.google.com/app" target="_blank" rel="noreferrer">
            Gemini <ExternalLink size={16} />
          </a>
        </div>
        <p className="mt-2 text-sm text-muted">Paste the prompt into any AI chat and copy its whole reply.</p>
      </Step>

      <Step n={2} title="Paste the AI’s reply">
        <div className="mb-2 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost !text-sm" onClick={pasteFromClipboard}>
            <ClipboardPaste size={18} /> Paste
          </button>
          <button className="btn btn-ghost !text-sm" onClick={() => fileRef.current?.click()}>
            <FileUp size={18} /> File
          </button>
          <input ref={fileRef} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <textarea
          className="input min-h-32 font-mono !text-sm"
          placeholder='{ "unit": "...", "words": [ ... ] }'
          value={json}
          onChange={(e) => {
            setJson(e.target.value)
            setRows(null)
          }}
        />
        {error && <div className="mt-2 rounded-xl bg-coral-light p-3 text-sm font-bold text-coral-dark dark:bg-coral/20 dark:text-coral">{error}</div>}
        {!rows && (
          <button className="btn btn-brand mt-3 w-full" disabled={!json.trim()} onClick={() => check()}>
            <Sparkles size={20} /> Check words
          </button>
        )}
      </Step>

      {rows && rows.length > 0 && (
        <Step n={3} title={`Review ${rows.length} words`}>
          {errors.length > 0 && (
            <details className="mb-3 rounded-xl bg-sun/15 p-3 text-sm">
              <summary className="font-bold">{errors.length} item(s) skipped</summary>
              <ul className="mt-2 list-disc pl-5">
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </details>
          )}
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={i}>
                <label className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2 ${r.include ? 'border-brand bg-brand/5' : 'border-line opacity-70'}`}>
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[var(--color-brand)]"
                    checked={r.include}
                    onChange={(e) => setRows((prev) => prev!.map((x, j) => (j === i ? { ...x, include: e.target.checked } : x)))}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-black">{r.data.english}</div>
                    <div className="truncate text-xs text-muted">
                      {r.data.transliteration}
                      {r.duplicateOf !== undefined && <span className="font-bold text-sun-dark"> · already added (tick to update)</span>}
                    </div>
                  </div>
                  <Arabic text={r.data.arabic} className="text-2xl" />
                </label>
              </li>
            ))}
          </ul>
          <button className="btn btn-brand mt-4 w-full" disabled={!selected} onClick={commit}>
            Add {selected} word{selected === 1 ? '' : 's'}
          </button>
        </Step>
      )}
    </div>
  )
}

function AddOne() {
  const { language } = useSettings()
  const [formKey, setFormKey] = useState(0)
  const [msg, setMsg] = useState('')
  const [lastUnit, setLastUnit] = useState('')

  return (
    <div className="pb-6">
      {msg && <div className="mb-3 rounded-xl bg-brand-light p-3 text-center font-bold text-brand-dark dark:bg-brand/20 dark:text-brand">{msg}</div>}
      <WordForm
        key={formKey}
        initial={{ ...EMPTY_FIELDS, unit: lastUnit }}
        submitLabel="Add word"
        onSubmit={async (f) => {
          const key = normalizeArabic(f.arabic)
          const dup = await db.words
            .where('key')
            .equals(key)
            .filter((w) => itemLang(w) === language && normalizeLatin(w.english) === normalizeLatin(f.english))
            .first()
          if (dup) {
            setMsg(`“${f.english}” is already in your words.`)
            return
          }
          await db.words.add({ ...candidateToWord(f, Date.now(), language), notes: f.notes })
          setMsg(`Added “${f.english}” ✓`)
          setLastUnit(f.unit)
          setFormKey((k) => k + 1)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    </div>
  )
}
