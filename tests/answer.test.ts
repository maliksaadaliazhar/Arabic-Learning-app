import { describe, expect, it } from 'vitest'
import { makeWord } from './helpers'
import { checkAnswer } from '../src/lib/answer'

const book = makeWord({ arabic: 'كِتَابٌ', transliteration: 'kitaab', english: 'book' })
const school = makeWord({ arabic: 'مَدْرَسَة', transliteration: 'madrasa', english: 'school' })
const yes = makeWord({ arabic: 'نَعَمْ', transliteration: 'naʿam', english: 'yes' })
const pen = makeWord({ arabic: 'قَلَم', transliteration: 'qalam', english: 'pen' })

describe('checkAnswer', () => {
  it.each([
    ['without harakat', 'كتاب', book],
    ['with harakat', 'كِتَابٌ', book],
    ['from an Urdu keyboard', 'کتاب', book],
    ['with ه for ة', 'مدرسه', school],
    ['from an Urdu keyboard, ending in ہ', 'مدرسہ', school],
    ['in Latin letters', 'Kitaab', book],
    ['with a short vowel in Latin', 'kitab', book],
    ['in chat spelling', 'na3am', yes],
  ])('accepts an answer %s', (_, typed, word) => {
    expect(checkAnswer(typed, word)).toBe('correct')
  })

  it('calls one typo close, including swapped letters', () => {
    expect(checkAnswer('كتب', book)).toBe('close')
    expect(checkAnswer('كاتب', book)).toBe('close')
    expect(checkAnswer('madrsaa', school)).toBe('close')
  })

  it('rejects wrong and empty answers', () => {
    expect(checkAnswer('بيت', book)).toBe('wrong')
    expect(checkAnswer('', book)).toBe('wrong')
    expect(checkAnswer('?', book)).toBe('wrong')
    expect(checkAnswer('علم', pen)).toBe('wrong') // a different three-letter word, not a typo
  })

  it('does not match a missing transliteration', () => {
    expect(checkAnswer('kitab', makeWord({ transliteration: '' }))).toBe('wrong')
  })

  it('accepts another saved word with the same meaning', () => {
    const synonym = makeWord({ arabic: 'سِفْر', english: 'Book' })
    expect(checkAnswer('سفر', book, [book, synonym, school])).toBe('correct')
    expect(checkAnswer('مدرسة', book, [book, synonym, school])).toBe('wrong')
  })
})
