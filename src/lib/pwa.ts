import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

let needRefresh = false
let dismissed = false
let updating = false
let registration: ServiceWorkerRegistration | null = null
let updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

async function safeUpdateCheck() {
  if (!registration || !navigator.onLine) return
  try {
    await registration.update()
  } catch {
    // Offline or network hiccup — ignore so offline experience is unaffected.
  }
}

export function initPwaUpdates() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return

  updateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true
      dismissed = false
      emit()
    },
    onRegisteredSW(_swUrl, r) {
      if (!r) return
      registration = r
      // Check for updates when returning to the app, reconnecting, or periodically while online.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void safeUpdateCheck()
      })
      window.addEventListener('online', () => {
        void safeUpdateCheck()
      })
      window.setInterval(() => {
        void safeUpdateCheck()
      }, CHECK_INTERVAL_MS)
    },
  })
}

export function useUpdateAvailable(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => needRefresh && !dismissed,
  )
}

export function useUpdatePending(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => needRefresh,
  )
}

export function useIsUpdating(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => updating,
  )
}

export function dismissUpdate() {
  dismissed = true
  emit()
}

export async function applyUpdate() {
  if (!updateFn || updating) return
  updating = true
  emit()
  try {
    await updateFn(true)
  } catch {
    updating = false
    emit()
  }
}

export async function checkForUpdates(): Promise<'offline' | 'available' | 'up-to-date' | 'unsupported'> {
  if (!('serviceWorker' in navigator)) return 'unsupported'
  if (needRefresh) {
    dismissed = false
    emit()
    return 'available'
  }
  if (!navigator.onLine) return 'offline'
  const reg = registration ?? (await navigator.serviceWorker.getRegistration()) ?? null
  if (!reg) return 'up-to-date'
  registration = reg
  try {
    await reg.update()
    if (reg.waiting || needRefresh) {
      needRefresh = true
      dismissed = false
      emit()
      return 'available'
    }
    return 'up-to-date'
  } catch {
    return navigator.onLine ? 'up-to-date' : 'offline'
  }
}
