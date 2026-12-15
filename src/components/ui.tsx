import { ChevronLeft, Volume2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { stripHarakat } from '../lib/arabic'
import { getLanguageMeta, type Language } from '../lib/language'
import { speak } from '../lib/speech'
import { useSettings } from '../hooks'
import { STRENGTH_META, strength } from '../lib/srs'
import type { SrsState } from '../db'

export function Arabic({
  text,
  className = '',
  harakat,
  lang,
}: {
  text: string
  className?: string
  /** Override the user's "show harakat" setting. */
  harakat?: boolean
  /** Override the active language code. */
  lang?: Language
}) {
  const settings = useSettings()
  const activeLang = lang ?? settings.language
  const meta = getLanguageMeta(activeLang)
  const show = meta.hasHarakat ? (harakat ?? settings.showHarakat) : true
  return (
    <span dir="rtl" lang={meta.htmlLang} className={`font-arabic ${className}`}>
      {show ? text : stripHarakat(text)}
    </span>
  )
}

export function SpeakButton({
  text,
  size = 'md',
  className = '',
  lang,
}: {
  text: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
  lang?: Language
}) {
  const settings = useSettings()
  const dims = size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-9 w-9' : 'h-11 w-11'
  const icon = size === 'lg' ? 28 : size === 'sm' ? 18 : 22
  return (
    <button
      type="button"
      aria-label="Play pronunciation"
      onClick={(e) => {
        e.stopPropagation()
        speak(text, settings.speechRate, lang ?? settings.language)
      }}
      className={`btn btn-sky !rounded-2xl !p-0 ${dims} ${className}`}
    >
      <Volume2 size={icon} strokeWidth={2.6} />
    </button>
  )
}

export function PageHeader({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="safe-top sticky top-0 z-20 bg-bg/90 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-4">
        {back && (
          <button
            onClick={() => (history.length > 1 ? navigate(-1) : navigate('/'))}
            className="-ml-2 grid h-10 w-10 place-items-center rounded-xl text-muted active:bg-surface-2"
            aria-label="Back"
          >
            <ChevronLeft size={28} strokeWidth={2.6} />
          </button>
        )}
        <h1 className="flex-1 truncate text-xl font-black">{title}</h1>
        {right}
      </div>
    </header>
  )
}

export function ProgressBar({ value, color = 'var(--color-brand)', className = '' }: { value: number; color?: string; className?: string }) {
  return (
    <div className={`h-4 overflow-hidden rounded-full bg-surface-2 ${className}`}>
      <div
        className="relative h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }}
      >
        <div className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/35" />
      </div>
    </div>
  )
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 12,
  color = 'var(--color-brand)',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--app-surface-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

export function StrengthBars({ srs, showLabel = false }: { srs: SrsState; showLabel?: boolean }) {
  const s = strength(srs)
  const meta = STRENGTH_META[s]
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-end gap-0.5" aria-label={meta.label}>
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="w-1.5 rounded-full"
            style={{
              height: 6 + i * 3,
              background: i <= meta.level ? meta.color : 'var(--app-line)',
            }}
          />
        ))}
      </div>
      {showLabel && (
        <span className="text-sm font-bold" style={{ color: meta.color }}>
          {meta.label}
        </span>
      )}
    </div>
  )
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition-colors ${
        active ? 'border-sky bg-sky/15 text-sky' : 'border-line bg-surface text-muted'
      }`}
    >
      {children}
    </button>
  )
}

export function Empty({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-12 text-center">
      <div className="mb-3 text-6xl">{emoji}</div>
      <h2 className="text-xl font-black">{title}</h2>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy, onCancel])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => !busy && onCancel()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-sm p-5 shadow-xl"
          >
            <h2 id="confirm-dialog-title" className="text-xl font-black">
              {title}
            </h2>
            <div className="mt-2 text-sm text-muted">{message}</div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" className="btn btn-ghost !py-3" disabled={busy} onClick={onCancel}>
                {cancelLabel}
              </button>
              <button type="button" className={`btn !py-3 ${danger ? 'btn-coral' : 'btn-brand'}`} disabled={busy} onClick={onConfirm}>
                {busy ? 'Deleting…' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
