import { motion } from 'motion/react'
import type { Word } from '../db'
import { Arabic } from './ui'

const TONES = {
  good: { bar: 'border-brand/30 bg-brand-light dark:bg-brand/20', title: 'text-brand-dark dark:text-brand', btn: 'btn-brand' },
  close: { bar: 'border-sun/40 bg-sun/15', title: 'text-sun-dark', btn: 'btn-sun' },
  bad: { bar: 'border-coral/30 bg-coral-light dark:bg-coral/20', title: 'text-coral-dark dark:text-coral', btn: 'btn-coral' },
}

/** Result bar that slides up after answering, with the right answer and a Continue button. */
export function FeedbackBar({
  tone,
  title,
  word,
  busy,
  autoFocus,
  onContinue,
}: {
  tone: keyof typeof TONES
  title: string
  word: Word
  busy: boolean
  /** Lets the Enter key continue. */
  autoFocus?: boolean
  onContinue: () => void
}) {
  const t = TONES[tone]
  return (
    <motion.div
      initial={{ y: 120 }}
      animate={{ y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      className="sticky bottom-0 z-20 mt-auto rounded-t-3xl bg-bg shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
    >
      <div role="status" className={`safe-bottom rounded-t-3xl border-t-2 px-4 pt-4 pb-4 ${t.bar}`}>
        <div className={`text-2xl font-black ${t.title}`}>{title}</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Arabic text={word.arabic} className={word.arabic.length > 18 ? 'text-2xl' : 'text-3xl'} />
          <span className="font-bold">= {word.english}</span>
        </div>
        <button autoFocus={autoFocus} disabled={busy} className={`btn mt-3 w-full ${t.btn}`} onClick={onContinue}>
          Continue
        </button>
      </div>
    </motion.div>
  )
}
