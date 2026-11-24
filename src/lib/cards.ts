import { promptSide, type PromptSide } from './practice.ts'
import type { Direction } from './types.ts'

export type CardSide = PromptSide

export function baseWordId(cardId: string): string {
  return cardId.endsWith(':en') ? cardId.slice(0, -3) : cardId
}

export function enCardId(wordId: string): string {
  return `${baseWordId(wordId)}:en`
}

export function explicitSide(card: { wordId: string; side?: string }): CardSide | null {
  if (card.side === 'de' || card.side === 'en') return card.side
  if (card.wordId.endsWith(':en')) return 'en'
  return null
}

export function includeInDirection(card: { wordId: string; side?: string }, direction: Direction): boolean {
  const side = explicitSide(card)
  if (direction === 'de-en') return side !== 'en'
  if (direction === 'en-de') return side !== 'de'
  return true
}

export function reviewSide(card: { wordId: string; side?: string }, direction: Direction): CardSide {
  return explicitSide(card) ?? promptSide(baseWordId(card.wordId), direction)
}

export function missingEnWordIds(wordIds: readonly string[], cardIds: ReadonlySet<string>): string[] {
  return wordIds.filter((id) => !id.endsWith(':en') && !cardIds.has(enCardId(id)))
}
