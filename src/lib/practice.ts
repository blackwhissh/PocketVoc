import { State } from 'ts-fsrs'
import { headword } from './format.ts'
import { wordInTopics } from './topics.ts'
import type { Direction, Level, Struggle, TopicId, Word } from './types.ts'

export type PromptSide = 'de' | 'en'

export function promptSide(wordId: string, direction: Direction): PromptSide {
  if (direction === 'de-en') return 'de'
  if (direction === 'en-de') return 'en'
  let hash = 0
  for (const char of wordId) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  return hash % 2 === 0 ? 'de' : 'en'
}

export function promptText(word: Word, side: PromptSide): string {
  if (side === 'de') return headword(word)
  return word.translations.join(' / ')
}

export function germanToSpeak(word: Word): string {
  const spoken = [headword(word)]
  if (word.example?.sentence) spoken.push(word.example.sentence)
  return spoken.join('. ')
}

export interface ProgressCard {
  wordId: string
  level: Level
  state: number
  stability: number
  scheduledDays: number
  lapses: number
  tags?: readonly string[]
}

export function summarizeProgress(
  cards: ProgressCard[],
  labels: ReadonlyMap<string, string>,
  selected: readonly Level[],
  topics: readonly TopicId[] = [],
): { remembered: number; struggling: Struggle[]; weak: Struggle[]; weakIds: string[] } {
  const allowed = new Set(selected)
  let remembered = 0
  const struggling: Struggle[] = []
  for (const card of cards) {
    if (!allowed.has(card.level) || !wordInTopics(card.tags ?? [], topics)) continue
    const sticking = card.state === State.Review && (card.stability >= 7 || card.scheduledDays >= 7)
    if (sticking) {
      remembered += 1
      continue
    }
    if (card.lapses >= 2 || card.state === State.Relearning) {
      struggling.push({
        wordId: card.wordId,
        label: labels.get(card.wordId) ?? card.wordId,
        lapses: card.lapses,
      })
    }
  }
  struggling.sort((a, b) => b.lapses - a.lapses || a.label.localeCompare(b.label, 'de'))
  return {
    remembered,
    struggling: struggling.slice(0, 4),
    weak: struggling,
    weakIds: struggling.map((item) => item.wordId),
  }
}
