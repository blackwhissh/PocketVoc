import { startOfLocalDay } from './format.ts'
import { localDayKey } from './settings.ts'
import { TOPICS, type DayCount, type Level, type TopicId } from './types.ts'

export function practiceStreak(reviewedAt: readonly number[], now: Date): number {
  const days = new Set(reviewedAt.map((stamp) => localDayKey(new Date(stamp))))
  if (days.size === 0) return 0
  const today = localDayKey(now)
  const yesterday = localDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  let cursor = days.has(today) ? today : yesterday
  if (!days.has(cursor)) return 0
  let streak = 0
  while (days.has(cursor)) {
    streak += 1
    cursor = shiftDay(cursor, -1)
  }
  return streak
}

export function weekReviewCount(reviewedAt: readonly number[], now: Date): number {
  const start = startOfWeek(now)
  return reviewedAt.filter((stamp) => stamp >= start).length
}

export function weekRecall(
  logs: readonly { reviewedAt: number; rating: number }[],
  now: Date,
): { recalled: number; total: number } {
  const start = startOfWeek(now)
  const week = logs.filter((log) => log.reviewedAt >= start)
  return { total: week.length, recalled: week.filter((log) => log.rating > 1).length }
}

export function lastSevenDays(reviewedAt: readonly number[], now: Date): DayCount[] {
  const counts = new Map<string, number>()
  for (const stamp of reviewedAt) {
    const key = localDayKey(new Date(stamp))
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const days: DayCount[] = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    days.push({
      label: date.toLocaleDateString('en', { weekday: 'narrow' }),
      reviews: counts.get(localDayKey(date)) ?? 0,
    })
  }
  return days
}

export function suggestTopic(
  cards: readonly { level: Level; lapses: number; tags?: readonly string[] }[],
  selected: readonly Level[],
  activeTopics: readonly TopicId[] = [],
): TopicId | null {
  const levels = new Set(selected)
  const scores = new Map<TopicId, number>()
  for (const card of cards) {
    if (!levels.has(card.level) || card.lapses < 1) continue
    const tags = new Set(card.tags ?? [])
    for (const topic of TOPICS) {
      if (!topic.tags.some((tag) => tags.has(tag))) continue
      scores.set(topic.id, (scores.get(topic.id) ?? 0) + card.lapses)
    }
  }
  let best: TopicId | null = null
  let bestScore = 1
  for (const topic of TOPICS) {
    const score = scores.get(topic.id) ?? 0
    if (score > bestScore) {
      best = topic.id
      bestScore = score
    }
  }
  if (best && activeTopics.length === 1 && activeTopics[0] === best) return null
  return best
}

function startOfWeek(now: Date): number {
  const mondayOffset = now.getDay() === 0 ? 6 : now.getDay() - 1
  return startOfLocalDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset))
}

function shiftDay(key: string, delta: number): string {
  const [year, month, day] = key.split('-').map(Number)
  return localDayKey(new Date(year, month - 1, day + delta))
}
