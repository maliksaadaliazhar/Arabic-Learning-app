import { Volume2 } from 'lucide-react'
import { AnimatePresence, motion, useAnimationControls } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { haptic } from '../lib/celebrate'
import { getLanguageMeta, type Language } from '../lib/language'
import { LESSON_STEPS, lessonWords, type LessonWord } from '../lib/lesson'
import { sfx } from '../lib/sfx'
import { speak, voiceMissing } from '../lib/speech'
import { Arabic, SpeakButton } from './ui'

/** Teaches three words: meet them, then pick their meanings. */
export function FirstLesson({
  lang,
  harakat,
  onDone,
}: {
  lang: Language
  harakat: boolean
  onDone: (missed: Set<string>) => void
}) {
  const words = useMemo(() => lessonWords(lang), [lang])
  const [i, setI] = useState(0)
  const [missed] = useState(() => new Set<string>())
  const step = LESSON_STEPS[i]
  const word = words[step.word]
  const next = () => (i + 1 < LESSON_STEPS.length ? setI(i + 1) : onDone(missed))

  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-6 flex justify-center gap-1.5" aria-hidden>
        {LESSON_STEPS.map((_, n) => (
          <span key={n} className={`h-2 rounded-full transition-all duration-300 ${n === i ? 'w-6 bg-sun' : n < i ? 'w-2 bg-sun' : 'w-2 bg-surface-2'}`} />
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={i}
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -40, opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="flex flex-1 flex-col"
        >
          {step.kind === 'meet' ? (
            <Meet word={word} lang={lang} harakat={harakat} onNext={next} />
          ) : (
            <Quiz word={word} words={words} lang={lang} harakat={harakat} onMiss={() => missed.add(word.arabic)} onNext={next} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Meet({ word, lang, harakat, onNext }: { word: LessonWord; lang: Language; harakat: boolean; onNext: () => void }) {
  const [open, setOpen] = useState(false)
  const reveal = () => {
    if (open) return
    setOpen(true)
    sfx.flip()
    haptic.tap()
    if (!voiceMissing(lang)) speak(word.arabic, 0.85, lang)
  }
  return (
    <>
      <div className="flex flex-1 flex-col justify-center">
        <h1 className="mb-5 text-center text-2xl font-black">{open ? `That’s “${word.english}”` : `A new ${getLanguageMeta(lang).name} word`}</h1>
        <div className="card relative flex min-h-64 flex-col items-center justify-center p-6 text-center shadow-[0_6px_0_var(--app-line)]">
          {!open && <button className="absolute inset-0 rounded-2xl" onClick={reveal} aria-label="Reveal the meaning" />}
          <Arabic text={word.arabic} lang={lang} harakat={harakat} className="block text-6xl leading-[1.6]" />
          <div className="text-lg font-bold text-muted">{word.transliteration}</div>
          {open ? (
            <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', bounce: 0.5 }} className="mt-3">
              <div className="text-3xl font-black text-brand-dark dark:text-brand">{word.english}</div>
              <SpeakButton text={word.arabic} lang={lang} className="mt-4" />
            </motion.div>
          ) : (
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
              className="mt-6 flex items-center gap-2 font-black text-sky"
            >
              <Volume2 size={20} /> Tap to hear and see it
            </motion.div>
          )}
        </div>
      </div>
      <button className="btn btn-brand mt-6 w-full" onClick={open ? onNext : reveal}>
        {open ? 'Got it' : 'Show meaning'}
      </button>
    </>
  )
}

function Quiz({
  word,
  words,
  lang,
  harakat,
  onMiss,
  onNext,
}: {
  word: LessonWord
  words: LessonWord[]
  lang: Language
  harakat: boolean
  onMiss: () => void
  onNext: () => void
}) {
  const [wrong, setWrong] = useState<string[]>([])
  const [right, setRight] = useState(false)
  const shake = useAnimationControls()

  useEffect(() => {
    if (!voiceMissing(lang)) speak(word.arabic, 0.85, lang)
  }, [word, lang])

  const choose = (w: LessonWord) => {
    if (right || wrong.includes(w.english)) return
    if (w === word) {
      setRight(true)
      sfx.correct()
      haptic.good()
    } else {
      setWrong([...wrong, w.english])
      onMiss()
      sfx.wrong()
      haptic.bad()
      shake.start({ x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.35 } })
    }
  }

  return (
    <>
      <motion.div animate={shake} className="flex flex-1 flex-col justify-center">
        <h1 className="text-center text-2xl font-black">{right ? 'You remembered it!' : wrong.length ? 'Not quite, try another' : 'What does this mean?'}</h1>
        <Arabic text={word.arabic} lang={lang} harakat={harakat} className="my-5 block text-center text-6xl leading-[1.6]" />
        <div className="grid gap-3">
          {words.map((w) => (
            <button
              key={w.english}
              onClick={() => choose(w)}
              disabled={right || wrong.includes(w.english)}
              className={`min-h-14 rounded-2xl border-2 px-4 text-lg font-black transition-all active:translate-y-0.5 ${
                right && w === word
                  ? 'border-brand bg-brand-light text-brand-dark dark:bg-brand/20 dark:text-brand'
                  : wrong.includes(w.english)
                    ? 'border-line bg-surface-2 text-muted line-through'
                    : right
                      ? 'border-line bg-surface opacity-50'
                      : 'border-line bg-surface shadow-[0_4px_0_var(--app-line)]'
              }`}
            >
              {w.english}
            </button>
          ))}
        </div>
      </motion.div>
      <button className="btn btn-brand mt-6 w-full" disabled={!right} onClick={onNext}>
        Continue
      </button>
    </>
  )
}
