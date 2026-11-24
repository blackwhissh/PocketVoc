import { clampNewLimit } from './format.ts'
import {
  DEFAULT_GOAL,
  DEFAULT_NEW_LIMIT,
  DIRECTIONS,
  LEVELS,
  REMINDER_HOURS,
  SESSION_SIZES,
  SETTINGS_ID,
  type Direction,
  TOPICS,
  type Level,
  type Retention,
  type SessionSize,
  type Settings,
  type TopicId,
} from './types.ts'
import { RETENTIONS } from './types.ts'

export function clampGoal(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_GOAL
  const stepped = Math.round(value / 5) * 5
  return Math.min(50, Math.max(5, stepped))
}

export function clampHour(value: number): number {
  if ((REMINDER_HOURS as readonly number[]).includes(value)) return value
  return 18
}

export function isDirection(value: unknown): value is Direction {
  return typeof value === 'string' && (DIRECTIONS as readonly string[]).includes(value)
}

export function sessionSizeOf(value: number | undefined): SessionSize {
  return (SESSION_SIZES as readonly number[]).includes(value ?? -1) ? (value as SessionSize) : 20
}

export function cleanTopics(values: readonly string[] | undefined): TopicId[] {
  const picked = new Set(values ?? [])
  return TOPICS.map((topic) => topic.id).filter((id) => picked.has(id))
}

export function retentionOf(value: number | undefined): Retention {
  return (RETENTIONS as readonly number[]).includes(value ?? -1) ? (value as Retention) : 90
}

export function withDefaults(
  input?: Partial<Omit<Settings, 'topics' | 'sessionSize' | 'retention'>> & {
    topics?: readonly string[]
    sessionSize?: number
    retention?: number
    collection?: string
  },
): Settings {
  const levels = (input?.levels ?? []).filter((level): level is Level =>
    (LEVELS as readonly string[]).includes(level),
  )
  return {
    id: SETTINGS_ID,
    levels: levels.length > 0 ? levels : ['A1'],
    dailyNewLimit: clampNewLimit(input?.dailyNewLimit ?? DEFAULT_NEW_LIMIT),
    dailyGoal: clampGoal(input?.dailyGoal ?? DEFAULT_GOAL),
    direction: isDirection(input?.direction) ? input.direction : 'de-en',
    reminders: input?.reminders === true,
    reminderHour: clampHour(input?.reminderHour ?? 18),
    speech: input?.speech !== false,
    topics: cleanTopics(input?.topics),
    sessionSize: sessionSizeOf(input?.sessionSize),
    retention: retentionOf(input?.retention),
    collection: input?.collection?.trim() ?? '',
  }
}

export function localDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}
