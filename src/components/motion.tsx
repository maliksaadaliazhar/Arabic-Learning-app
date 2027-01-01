import { animate, motion, useReducedMotion, type Variants } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'

const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } }
const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 380, damping: 30 } },
}

/** Children wrapped in <Rise> appear one after another. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={list} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  )
}

export function Rise({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={item} className={className}>
      {children}
    </motion.div>
  )
}

/** A number that counts up to its value. */
export function CountUp({ value, prefix = '', suffix = '' }: { value: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const reduced = useReducedMotion()
  const format = (n: number) => `${prefix}${Math.round(n).toLocaleString()}${suffix}`
  useEffect(() => {
    const show = (n: number) => {
      from.current = n
      if (ref.current) ref.current.textContent = `${prefix}${Math.round(n).toLocaleString()}${suffix}`
    }
    if (reduced) return show(value)
    const controls = animate(from.current, value, { duration: 0.8, ease: 'easeOut', onUpdate: show })
    return () => controls.stop()
  }, [value, reduced, prefix, suffix])
  return (
    <span ref={ref} aria-label={format(value)}>
      {format(reduced ? value : 0)}
    </span>
  )
}
