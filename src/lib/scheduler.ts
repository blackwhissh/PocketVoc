import { createEmptyCard, fsrs, generatorParameters } from 'ts-fsrs'
import type { Card, CardInput, Grade, RecordLog } from 'ts-fsrs'
import { Rating, State } from 'ts-fsrs'
import type { StoredCard } from './types.ts'

export { Rating, State }
export const RATING_ORDER = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const

const RATING_LABEL: Record<Grade, string> = {
  [Rating.Again]: 'Again',
  [Rating.Hard]: 'Hard',
  [Rating.Good]: 'Good',
  [Rating.Easy]: 'Easy',
}

export function ratingLabel(rating: Grade): string {
  return RATING_LABEL[rating]
}

export function makeScheduler(enableFuzz: boolean) {
  return fsrs(
    generatorParameters({
      enable_fuzz: enableFuzz,
      enable_short_term: true,
      request_retention: 0.9,
    }),
  )
}

const scheduler = makeScheduler(true)

export function emptyCard(now: Date): Card {
  return createEmptyCard(now)
}

export function previewRatings(card: CardInput, now: Date, fuzz = true): RecordLog {
  const engine = fuzz ? scheduler : makeScheduler(false)
  return engine.repeat(card, now)
}

export function toCardInput(card: StoredCard): CardInput {
  return {
    due: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review,
  }
}

export function storedFromCard(wordId: string, card: Card): StoredCard {
  return {
    wordId,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    ...(card.last_review ? { last_review: card.last_review.getTime() } : {}),
  }
}

export function shouldRequeue(rating: Grade, due: number, now: number, times: number): boolean {
  if (rating !== Rating.Again) return false
  if (times >= 2) return false
  return due - now <= 20 * 60_000
}
