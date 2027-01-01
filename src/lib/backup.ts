import { db, saveSettings } from '../db'
import { dayKey } from './dates'

const APP = 'kalimat'
const VERSION = 1

const DAY = 24 * 60 * 60 * 1000
const REMIND_AFTER_DAYS = 14
const FIRST_REMINDER_DAYS = 3
const SNOOZE_DAYS = 3

/** Should Home remind you to back up? New users get a few days before the first reminder. */
export function isBackupDue(
  s: { lastBackupAt: number; backupSnoozedUntil: number },
  oldestWordAt: number | undefined,
  now = Date.now(),
): boolean {
  if (oldestWordAt === undefined || now < s.backupSnoozedUntil) return false
  return s.lastBackupAt ? now - s.lastBackupAt >= REMIND_AFTER_DAYS * DAY : now - oldestWordAt >= FIRST_REMINDER_DAYS * DAY
}

export const snoozeBackupReminder = () => saveSettings({ backupSnoozedUntil: Date.now() + SNOOZE_DAYS * DAY })

/** Returns false if you closed the share sheet without saving. */
export async function exportBackup(): Promise<boolean> {
  const data = {
    app: APP,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    words: await db.words.toArray(),
    reviews: await db.reviews.toArray(),
    days: await db.days.toArray(),
    meta: await db.meta.toArray(),
    notes: await db.notes.toArray(),
  }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const name = `kalimat-backup-${dayKey()}.json`
  const file = new File([blob], name, { type: 'application/json' })

  // On Android the share sheet lets you save straight to Drive/Files.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Kalimat backup' })
      await saveSettings({ lastBackupAt: Date.now() })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  await saveSettings({ lastBackupAt: Date.now() })
  return true
}

export async function restoreBackup(text: string): Promise<{ words: number }> {
  const data = JSON.parse(text)
  if (data?.app !== APP || !Array.isArray(data.words)) {
    throw new Error('This isn’t a Kalimat backup file. (To add new words, use Add → AI import.)')
  }
  await db.transaction('rw', [db.words, db.reviews, db.days, db.meta, db.notes], async () => {
    await Promise.all([db.words.clear(), db.reviews.clear(), db.days.clear(), db.meta.clear(), db.notes.clear()])
    await db.notes.bulkAdd(data.notes ?? [])
    await db.words.bulkAdd(data.words)
    await db.reviews.bulkAdd(data.reviews ?? [])
    await db.days.bulkAdd(data.days ?? [])
    await db.meta.bulkPut(data.meta ?? [])
  })
  await saveSettings({ lastBackupAt: Date.now() }) // you clearly have this backup file
  return { words: data.words.length }
}

export async function resetEverything() {
  await db.transaction('rw', [db.words, db.reviews, db.days, db.meta, db.notes], async () => {
    await Promise.all([db.words.clear(), db.reviews.clear(), db.days.clear(), db.meta.clear(), db.notes.clear()])
  })
}
