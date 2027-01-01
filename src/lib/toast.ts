import { useSyncExternalStore } from 'react'

export type ToastTone = 'good' | 'fire' | 'info' | 'bad'
export interface Toast {
  id: number
  text: string
  tone: ToastTone
}

const VISIBLE_MS = 2600
let current: Toast | null = null
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(t: Toast | null) {
  current = t
  listeners.forEach((l) => l())
}

/** Shows a short message at the top of the screen. A new one replaces the last. */
export function toast(text: string, tone: ToastTone = 'good') {
  clearTimeout(timer)
  set({ id: nextId++, text, tone })
  timer = setTimeout(() => set(null), VISIBLE_MS)
}

export function dismissToast() {
  clearTimeout(timer)
  set(null)
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
  )
}
