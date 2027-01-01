import { useState } from 'react'
import type { Settings, Word } from '../db'
import { checkAnswer, type AnswerResult } from '../lib/answer'
import { haptic } from '../lib/celebrate'
import { getLanguageMeta } from '../lib/language'
import { randomPraise } from '../lib/session'
import { sfx } from '../lib/sfx'
import { speak } from '../lib/speech'
import { Rating, type Grade } from '../lib/srs'
import { FeedbackBar } from './FeedbackBar'

const GRADE: Record<AnswerResult, Grade> = { correct: Rating.Good, close: Rating.Hard, wrong: Rating.Again }

export function TypeAnswer({
  word,
  pool,
  settings,
  busy,
  onGrade,
}: {
  word: Word
  pool: Word[]
  settings: Settings
  busy: boolean
  onGrade: (g: Grade) => void
}) {
  const langName = getLanguageMeta(settings.language).name
  const [text, setText] = useState('')
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [praise] = useState(randomPraise)

  const submit = (answer: string) => {
    if (result) return
    const r = checkAnswer(answer, word, pool)
    setResult(r)
    if (settings.soundEffects) (r === 'wrong' ? sfx.wrong : sfx.correct)()
    speak(word.arabic, settings.speechRate, settings.language)
    if (r === 'wrong') haptic.bad()
    else haptic.good()
  }

  return (
    <div className="flex flex-1 flex-col">
      <form
        className="flex-1 px-4 pb-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) submit(text)
        }}
      >
        <h2 className="mt-6 text-xl font-black">Type this in {langName}</h2>
        <div className={`my-8 text-center font-black ${word.english.length > 24 ? 'text-2xl leading-snug' : 'text-4xl'}`}>{word.english}</div>
        <input
          className="input !py-4 text-center !text-2xl"
          dir="auto"
          aria-label={`Your answer in ${langName}`}
          placeholder="Your answer"
          value={text}
          readOnly={result !== null}
          autoFocus
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="mt-2 text-center text-sm text-muted">
          {word.transliteration ? `${langName} or Latin letters both work.` : `Use ${langName} letters.`} Vowel marks are optional.
        </p>
        {!result && (
          <div className="mt-6 grid gap-3">
            <button type="submit" className="btn btn-brand w-full" disabled={!text.trim()}>
              Check
            </button>
            <button type="button" className="btn btn-ghost w-full" onClick={() => submit('')}>
              I don’t know
            </button>
          </div>
        )}
      </form>
      {result && (
        <FeedbackBar
          tone={result === 'correct' ? 'good' : result === 'close' ? 'close' : 'bad'}
          title={result === 'correct' ? praise : result === 'close' ? 'Almost! Check the spelling:' : 'Correct answer:'}
          word={word}
          busy={busy}
          autoFocus
          onContinue={() => onGrade(GRADE[result])}
        />
      )}
    </div>
  )
}
