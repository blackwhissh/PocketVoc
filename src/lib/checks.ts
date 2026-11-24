import { promptText } from './practice.ts'
import { clozeSentence } from './sentence.ts'
import type { PromptSide } from './practice.ts'
import type { Word } from './types.ts'

export type CheckKind = 'article' | 'plural' | 'pattern'

export interface WordCheck {
  kind: CheckKind
  label: string
}

export function wordChecks(word: Word): WordCheck[] {
  const checks: WordCheck[] = []
  if (word.wordType === 'noun' && word.article) checks.push({ kind: 'article', label: 'Article' })
  if (word.wordType === 'noun' && word.plural?.trim()) checks.push({ kind: 'plural', label: 'Plural' })
  if (word.pattern?.trim()) checks.push({ kind: 'pattern', label: 'Pattern' })
  return checks
}

export function checkExpected(word: Word, kind: CheckKind): string {
  if (kind === 'article') return word.article ?? ''
  if (kind === 'plural') return word.plural ?? ''
  return word.pattern ?? ''
}

export function promptForCheck(word: Word, side: PromptSide, kind: CheckKind | undefined): string {
  if (kind === 'article' && side === 'de') return word.german
  if (side === 'de' && word.cloze && word.example?.sentence) {
    const blank = clozeSentence(word.example.sentence, word.german)
    if (blank) return blank
  }
  return promptText(word, side)
}

export function answersMatch(kind: CheckKind, expected: string, given: string): boolean {
  if (kind === 'article') return fold(given) === fold(expected)
  const want = fold(expected)
  const got = fold(given)
  if (!want || !got) return false
  if (want === got) return true
  const bareWant = stripArticle(want)
  const bareGot = stripArticle(got)
  return bareWant.length > 0 && bareWant === bareGot
}

export function checkCorrection(kind: CheckKind, expected: string): string {
  if (kind === 'article') return `Article is ${expected}.`
  if (kind === 'plural') return `Plural is ${expected}.`
  return `Pattern is ${expected}.`
}

function fold(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('de-DE')
    .replace(/…/g, '')
    .replace(/\.+/g, '')
    .replace(/[?!;:,'"“”„]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripArticle(value: string): string {
  return value.replace(/^(der|die|das|ein|eine|einen|einem|einer)\s+/, '')
}
