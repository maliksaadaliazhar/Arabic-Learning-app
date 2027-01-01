import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DAY, makeWord, resetDb } from './helpers'
import { db, getSettings } from '../src/db'
import { ARABIC_PACKS } from '../src/data/packs'
import { STARTER_PACK } from '../src/data/starter'
import { hasArabic, normalizeArabic, normalizeLatin, stripHarakat } from '../src/lib/arabic'
import { exportBackup, isBackupDue, restoreBackup } from '../src/lib/backup'
import { addPack, commitImport, packMissingCount, parseImport } from '../src/lib/importer'

beforeEach(() => resetDb())

describe('import', () => {
  it('reads JSON wrapped in chatter and code fences', async () => {
    const { rows, errors } = await parseImport('Sure!\n```json\n{"unit":"U1","words":[{"arabic":"بيت","english":"house"},{"arabic":"x","english":"bad"},]}\n```\nEnjoy')
    expect(rows.map((r) => [r.data.arabic, r.data.unit])).toEqual([['بيت', 'U1']])
    expect(errors).toHaveLength(1)
  })

  it('keeps saved details when a re-import leaves them blank, and updates the ones it has', async () => {
    const saved = makeWord({ arabic: 'بَيْت', english: 'house', plural: 'بُيُوت', root: 'ب ي ت', unit: 'Home', tags: ['home'] })
    await db.words.add(saved)
    const { rows } = await parseImport('{"words":[{"arabic":"بيت","english":"house","transliteration":"bayt"}]}')
    expect(rows[0]).toMatchObject({ duplicateOf: saved.id, include: false })
    expect(await commitImport([{ ...rows[0], include: true }])).toEqual({ added: 0, updated: 1 })
    expect(await db.words.get(saved.id!)).toEqual({ ...saved, transliteration: 'bayt' })
  })
})

describe('word packs', () => {
  const all = ARABIC_PACKS.flatMap((p) => p.words)

  it('have complete, vowelled entries', () => {
    for (const w of all) {
      expect(hasArabic(w.arabic) && w.english && w.transliteration, w.english).toBeTruthy()
      expect(stripHarakat(w.arabic), w.english).not.toBe(w.arabic)
      if (w.root) expect(w.root, w.english).toMatch(/^\p{L} \p{L} \p{L}$/u)
    }
  })

  it('do not repeat words across packs or the starter pack', () => {
    const sigs = [...STARTER_PACK.words, ...all].map((w) => `${normalizeArabic(w.arabic)}|${normalizeLatin(w.english)}`)
    expect(sigs.filter((s, i) => sigs.indexOf(s) !== i)).toEqual([])
  })

  it('add every word once', async () => {
    const [pack] = ARABIC_PACKS
    expect(await packMissingCount(pack, 'ar')).toBe(pack.words.length)
    expect((await addPack(pack, 'ar')).added).toBe(pack.words.length)
    expect(await packMissingCount(pack, 'ar')).toBe(0)
    expect((await addPack(pack, 'ar')).added).toBe(0)
  })
})

describe('backup', () => {
  it('restores exactly what was exported', async () => {
    await db.words.bulkAdd([makeWord(), makeWord({ arabic: 'بيت', english: 'house' })])
    await db.days.add({ day: '2026-01-01', reviews: 20, xp: 200, goalMet: true, frozen: false })
    const words = await db.words.toArray()
    let file: File | undefined
    vi.stubGlobal('navigator', { canShare: () => true, share: async (d: { files: File[] }) => void (file = d.files[0]) })
    expect(await exportBackup()).toBe(true)
    expect((await getSettings()).lastBackupAt).toBeGreaterThan(0)
    vi.unstubAllGlobals()

    await resetDb()
    expect(await restoreBackup(await file!.text())).toEqual({ words: 2 })
    expect(await db.words.toArray()).toEqual(words)
    expect(await db.days.count()).toBe(1)
  })

  it('does not count a cancelled share as a backup', async () => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' })
    vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(abort) })
    expect(await exportBackup()).toBe(false)
    vi.unstubAllGlobals()
    expect((await getSettings()).lastBackupAt).toBe(0)
  })

  it('keeps current data when the file is not a usable backup', async () => {
    await db.words.add(makeWord())
    await expect(restoreBackup('{"app":"other","words":[]}')).rejects.toThrow('isn’t a Kalimat backup')
    const dup = makeWord()
    await expect(restoreBackup(JSON.stringify({ app: 'kalimat', words: [dup, dup] }))).rejects.toThrow()
    expect(await db.words.count()).toBe(1)
  })

  it('reminds at the right time', () => {
    const now = 1000 * DAY
    const due = (last: number, oldest?: number, snooze = 0) => isBackupDue({ lastBackupAt: last, backupSnoozedUntil: snooze }, oldest, now)
    expect(due(0, undefined)).toBe(false) // no words
    expect(due(0, now - DAY)).toBe(false) // just started
    expect(due(0, now - 4 * DAY)).toBe(true)
    expect(due(now - 13 * DAY, 1)).toBe(false)
    expect(due(now - 15 * DAY, 1)).toBe(true)
    expect(due(now - 15 * DAY, 1, now + DAY)).toBe(false) // snoozed
  })
})
