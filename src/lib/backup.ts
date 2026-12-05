import { db } from '../db'
import { dayKey } from './dates'

const APP = 'kalimat'
const VERSION = 1

export async function exportBackup(): Promise<void> {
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
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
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
  return { words: data.words.length }
}

export async function resetEverything() {
  await db.transaction('rw', [db.words, db.reviews, db.days, db.meta, db.notes], async () => {
    await Promise.all([db.words.clear(), db.reviews.clear(), db.days.clear(), db.meta.clear(), db.notes.clear()])
  })
}
