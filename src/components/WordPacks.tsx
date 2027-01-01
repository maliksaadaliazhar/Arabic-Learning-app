import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { ARABIC_PACKS, type WordPack } from '../data/packs'
import { useSettings } from '../hooks'
import { addPack, packMissingCount } from '../lib/importer'
import { StarterPackCard } from './StarterPack'

function PackRow({ pack }: { pack: WordPack }) {
  const missing = useLiveQuery(() => packMissingCount(pack, 'ar'), [pack])
  const [busy, setBusy] = useState(false)
  if (missing === undefined) return null

  return (
    <li className="card flex items-center gap-3 p-4">
      <span className="text-4xl">{pack.emoji}</span>
      <div className="min-w-0 flex-1">
        <div className="font-black">{pack.title}</div>
        <div className="text-sm text-muted">
          {pack.words.length} words. {pack.text}
        </div>
      </div>
      {missing === 0 ? (
        <span className="flex items-center gap-1 text-sm font-black text-brand">
          <Check size={18} strokeWidth={3} /> Added
        </span>
      ) : (
        <button
          className="btn btn-brand !px-4 !py-2.5 !text-sm"
          aria-label={`Add ${missing} words from ${pack.title}`}
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await addPack(pack, 'ar')
            } finally {
              setBusy(false)
            }
          }}
        >
          Add {missing}
        </button>
      )}
    </li>
  )
}

/** One-tap topic packs, shown on the Add page. */
export function WordPacks() {
  const { language } = useSettings()
  return (
    <div className="pb-4">
      <StarterPackCard />
      {language === 'ar' ? (
        <ul className="space-y-3">
          {ARABIC_PACKS.map((p) => (
            <PackRow key={p.id} pack={p} />
          ))}
        </ul>
      ) : (
        <p className="p-4 text-center text-muted">Topic packs are only available for Arabic so far.</p>
      )}
    </div>
  )
}
