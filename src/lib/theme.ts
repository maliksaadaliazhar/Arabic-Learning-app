export type ThemeMode = 'system' | 'light' | 'dark'

const THEME_STORAGE_KEY = 'kalimat:theme'

/** Resolve whether dark mode should be active for a given theme setting. */
export function resolveDark(theme: ThemeMode): boolean {
  if (theme === 'dark') return true
  if (theme === 'light') return false
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

/** Read the last-applied theme from localStorage for instant pre-render styling. */
export function getCachedTheme(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY)
    if (v === 'light' || v === 'dark' || v === 'system') return v
  } catch {
    // Ignore storage access errors.
  }
  return 'system'
}

/** Apply the theme class on <html> and cache the preference. */
export function applyTheme(theme: ThemeMode): boolean {
  const isDark = resolveDark(theme)
  document.documentElement.classList.toggle('dark', isDark)
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Ignore storage access errors.
  }
  return isDark
}
