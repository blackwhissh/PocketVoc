import { State } from 'ts-fsrs'
import { wordInTopics } from './topics.ts'
import type { Level, PracticePlan, TopicId } from './types.ts'
import { SESSION_SIZE } from './types.ts'

export interface DeckCard {
  wordId: string
  level: Level
  due: number
  state: number
  order: number
  tags?: readonly string[]
}

export function planPractice(input: {
  cards: DeckCard[]
  selected: readonly Level[]
  now: number
  introducedToday: number
  practicedToday: number
  dailyNewLimit: number
  topics?: readonly TopicId[]
  sessionSize?: number
}): Omit<PracticePlan, 'remembered' | 'struggling' | 'weakIds' | 'weak' | 'days' | 'collections' | 'streak' | 'weekReviews' | 'weekRecalled' | 'suggestion' | 'nextLabel' | 'nextId'> {
  const selected = new Set(input.selected)
  const topics = input.topics ?? []
  const cards = input.cards.filter(
    (card) => selected.has(card.level) && wordInTopics(card.tags ?? [], topics),
  )
  const byDue = (a: DeckCard, b: DeckCard) => a.due - b.due || a.wordId.localeCompare(b.wordId)

  const learning = cards
    .filter(
      (card) =>
        (card.state === State.Learning || card.state === State.Relearning) && card.due <= input.now,
    )
    .sort(byDue)
  const reviews = cards
    .filter((card) => card.state === State.Review && card.due <= input.now)
    .sort(byDue)
  const fresh = cards
    .filter((card) => card.state === State.New)
    .sort((a, b) => a.order - b.order || a.wordId.localeCompare(b.wordId))
  const budget = Math.max(0, input.dailyNewLimit - input.introducedToday)
  const newCards = fresh.slice(0, budget)
  const ready = [...learning, ...reviews, ...newCards]
  const sessionSize = input.sessionSize ?? SESSION_SIZE

  const future = cards
    .filter((card) => card.state !== State.New && card.due > input.now)
    .sort(byDue)

  return {
    dueReviews: learning.length + reviews.length,
    newAvailable: newCards.length,
    newWaiting: fresh.length - newCards.length,
    practicedToday: input.practicedToday,
    nextDue: future[0]?.due ?? null,
    readyIds: ready.map((card) => card.wordId),
    sessionIds: ready.slice(0, sessionSize).map((card) => card.wordId),
  }
}
