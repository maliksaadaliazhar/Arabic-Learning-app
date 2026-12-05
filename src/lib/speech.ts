// Arabic pronunciation using the phone's built-in text-to-speech voices.

let cachedVoice: SpeechSynthesisVoice | null | undefined

function pickVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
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

export function hasArabicVoice(): boolean {
  if (cachedVoice === undefined) cachedVoice = pickVoice()
  return !!cachedVoice
}

if (speechSupported()) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedVoice = pickVoice()
  })
}

export function speak(text: string, rate = 0.85) {
  if (!speechSupported() || !text) return
  if (cachedVoice === undefined || cachedVoice === null) cachedVoice = pickVoice()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = cachedVoice?.lang ?? 'ar-SA'
  if (cachedVoice) u.voice = cachedVoice
  u.rate = rate
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(u)
}
