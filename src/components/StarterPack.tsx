import { useLiveQuery } from 'dexie-react-hooks'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { STARTER_COUNT } from '../data/starter'
import { addStarterPack, starterMissingCount } from '../lib/importer'

/** One-tap button that adds the built-in Starter (بِدَايَة) word pack. */
export function StarterPackButton({ className = '' }: { className?: string }) {
  const missing = useLiveQuery(starterMissingCount, [])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  if (missing === undefined) return null
  if (msg) return <div className={`rounded-xl bg-brand-light p-3 text-center font-bold text-brand-dark dark:bg-brand/20 dark:text-brand ${className}`}>{msg}</div>
  if (missing === 0) return null

  return (
    <button
      className={`btn btn-sun w-full ${className}`}
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          const r = await addStarterPack()
          setMsg(r.added ? `Added ${r.added} starter words ✓` : 'You already have all the starter words.')
        } finally {
          setBusy(false)
        }
      }}
    >
      <Sparkles size={20} /> {missing < STARTER_COUNT ? `Add ${missing} more words` : `Add ${STARTER_COUNT} starter words`}
    </button>
  )
}

/** Card shown on the Add page. */
export function StarterPackCard() {
  const missing = useLiveQuery(starterMissingCount, [])
  // Keep the card on screen after adding so its success message stays visible.
  const [shown, setShown] = useState(false)
  if (missing && !shown) setShown(true)
  if (!missing && !shown) return null
  return (
    <section className="card mb-4 overflow-hidden">
      <div className="flex items-center gap-3 bg-sun/20 p-4">
        <span className="font-arabic text-4xl leading-none" dir="rtl" lang="ar">
          بِدَايَة
        </span>
        <div>
          <div className="text-lg font-black">Starter pack</div>
          <div className="text-sm text-muted">
            {STARTER_COUNT} beginner words: greetings, family, food, places, verbs & more.
          </div>
        </div>
      </div>
      <div className="p-4">
        <StarterPackButton />
      </div>
    </section>
  )
}
