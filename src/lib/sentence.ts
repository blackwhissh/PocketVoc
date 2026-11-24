import type { Article } from './types.ts'

const ARTICLES = new Set(['der', 'die', 'das'])

const SKIP = new Set([
  'und',
  'oder',
  'aber',
  'denn',
  'ist',
  'sind',
  'war',
  'bin',
  'bist',
  'seid',
  'zu',
  'zur',
  'zum',
  'in',
  'im',
  'an',
  'am',
  'auf',
  'mit',
  'von',
  'vom',
  'für',
  'aus',
  'bei',
  'nach',
  'vor',
  'über',
  'unter',
  'durch',
  'ohne',
  'um',
  'als',
  'wie',
  'auch',
  'nicht',
  'nur',
  'sehr',
  'hier',
  'dort',
  'ein',
  'eine',
  'einen',
  'einem',
  'einer',
  'kein',
  'keine',
  'den',
  'dem',
  'des',
  'der',
  'die',
  'das',
])

export interface SentencePiece {
  german: string
  article?: Article
}

export function splitSentence(sentence: string): SentencePiece[] {
  const tokens = sentence
    .replace(/[„"“”.,!?;:()[\]]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean)
  const pieces: SentencePiece[] = []
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index] ?? ''
    const lower = token.toLocaleLowerCase('de-DE')
    const next = tokens[index + 1]
    const nextLower = next?.toLocaleLowerCase('de-DE') ?? ''
    if (ARTICLES.has(lower) && next && !SKIP.has(nextLower)) {
      pieces.push({ german: next, article: lower as Article })
      index += 1
      continue
    }
    if (SKIP.has(lower) || lower.length < 2) continue
    pieces.push({ german: token })
  }
  return pieces
}

export function clozeSentence(sentence: string, german: string): string | null {
  const escaped = german.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(escaped, 'i')
  if (!pattern.test(sentence)) return null
  return sentence.replace(pattern, '____')
}
