import { CircleAlert, CircleCheck, Flame, Info } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { dismissToast, useToast, type ToastTone } from '../lib/toast'

const ICON: Record<ToastTone, { Icon: typeof Info; color: string }> = {
  good: { Icon: CircleCheck, color: 'text-brand' },
  fire: { Icon: Flame, color: 'text-flame' },
  info: { Icon: Info, color: 'text-sky' },
  bad: { Icon: CircleAlert, color: 'text-coral' },
}

export function Toaster() {
  const t = useToast()
  const tone = t && ICON[t.tone]
  return (
    <div role="status" aria-live="polite" className="safe-top pointer-events-none fixed inset-x-0 top-0 z-60 flex justify-center px-4">
      <AnimatePresence mode="popLayout">
        {t && tone && (
          <motion.button
            key={t.id}
            type="button"
            initial={{ y: -40, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -30, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
            onClick={dismissToast}
            className="pointer-events-auto mt-3 flex max-w-sm items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 py-2.5 text-left font-black shadow-lg"
          >
            <tone.Icon size={22} strokeWidth={2.6} className={`shrink-0 ${tone.color}`} />
            {t.text}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
