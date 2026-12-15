export type Language = 'ar' | 'ps'

export interface LanguageMeta {
  code: Language
  name: string
  nativeName: string
  htmlLang: string
  defaultSpeechLang: string
  greeting: string
  hello: string
  starterBadge: string
  sampleWord: string
  samplePlain: string
  sampleTranslit: string
  sampleEnglish: string
  hasHarakat: boolean
  hasRoot: boolean
}

export const LANGUAGES: Record<Language, LanguageMeta> = {
  ar: {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    htmlLang: 'ar',
    defaultSpeechLang: 'ar-SA',
    greeting: 'أَهْلًا وَسَهْلًا',
    hello: 'مَرْحَبًا',
    starterBadge: 'بِدَايَة',
    sampleWord: 'كِتَابٌ',
    samplePlain: 'كتاب',
    sampleTranslit: 'kitaab',
    sampleEnglish: 'book',
    hasHarakat: true,
    hasRoot: true,
  },
  ps: {
    code: 'ps',
    name: 'Pashto',
    nativeName: 'پښتو',
    htmlLang: 'ps',
    defaultSpeechLang: 'ps-AF',
    greeting: 'په خیر راغلئ',
    hello: 'سلام',
    starterBadge: 'پیل',
    sampleWord: 'کتاب',
    samplePlain: 'کتاب',
    sampleTranslit: 'kitaab',
    sampleEnglish: 'book',
    hasHarakat: false,
    hasRoot: false,
  },
}

export const LANGUAGE_LIST: LanguageMeta[] = [LANGUAGES.ar, LANGUAGES.ps]

export function getLanguageMeta(lang: Language = 'ar'): LanguageMeta {
  return LANGUAGES[lang] ?? LANGUAGES.ar
}
