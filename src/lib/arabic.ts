// Arabic text helpers.

// Harakat (short vowels, shadda, sukun, tanween), superscript alef, Quranic marks and tatweel.
const HARAKAT_RE = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g

/** Remove vowel marks so the word can be shown "plain". */
export function stripHarakat(s: string): string {
  return s.replace(HARAKAT_RE, '')
}

/** Normalised form used for duplicate detection and searching. */
export function normalizeArabic(s: string): string {
  return stripHarakat(s)
    .replace(/[آأإٱ]/g, 'ا') // آ أ إ ٱ -> ا
    .replace(/ى/g, 'ي') // ى -> ي
    .replace(/\s+/g, ' ')
    .trim()
}

export function hasArabic(s: string): boolean {
  return /[؀-ۿ]/.test(s)
}

export function normalizeLatin(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
