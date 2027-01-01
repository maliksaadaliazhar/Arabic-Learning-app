// Pronunciation using the device's built-in text-to-speech voices.
import { getLanguageMeta, type Language } from './language'

const cachedVoices: Partial<Record<Language, SpeechSynthesisVoice | null>> = {}

function pickVoice(lang: Language): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
  if (lang === 'ps') {
    const pashto = voices.filter((v) => v.lang.toLowerCase().startsWith('ps'))
    return (
      pashto.find((v) => /ps[-_](AF|PK)/i.test(v.lang) && /google/i.test(v.name)) ??
      pashto[0] ??
      null
    )
  }
  const arabic = voices.filter((v) => v.lang.toLowerCase().startsWith('ar'))
  return (
    arabic.find((v) => /ar[-_]SA/i.test(v.lang) && /google/i.test(v.name)) ??
    arabic.find((v) => /ar[-_]SA/i.test(v.lang)) ??
    arabic[0] ??
    null
  )
}

export function speechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function hasVoice(lang: Language = 'ar'): boolean {
  if (cachedVoices[lang] === undefined) cachedVoices[lang] = pickVoice(lang)
  return !!cachedVoices[lang]
}

export function hasArabicVoice(): boolean {
  return hasVoice('ar')
}

if (speechSupported()) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedVoices.ar = pickVoice('ar')
    cachedVoices.ps = pickVoice('ps')
  })
}

/** True when the device has voices, but none for this language (so playing would be silent or wrong). */
export function voiceMissing(lang: Language): boolean {
  return !speechSupported() || (window.speechSynthesis.getVoices().length > 0 && !hasVoice(lang))
}

export function speak(text: string, rate = 0.85, lang: Language = 'ar', onEnd?: () => void) {
  if (!speechSupported() || !text) return onEnd?.()
  if (cachedVoices[lang] === undefined || cachedVoices[lang] === null) cachedVoices[lang] = pickVoice(lang)
  const voice = cachedVoices[lang]
  const u = new SpeechSynthesisUtterance(text)
  u.lang = voice?.lang ?? getLanguageMeta(lang).defaultSpeechLang
  if (voice) u.voice = voice
  u.rate = rate
  if (onEnd) u.onend = u.onerror = onEnd
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(u)
}
