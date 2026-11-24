export const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const
export type Level = (typeof LEVELS)[number]

export const LEVEL_FOCUS: Record<Level, string> = {
  A1: 'Greetings, food, family, everyday words',
  A2: 'Housing, errands, travel, work',
  B1: 'Opinions, experiences, abstract words',
  B2: 'Nuance, formal language, precise terms',
}

export const WORD_TYPES = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'] as const
export type WordType = (typeof WORD_TYPES)[number]

export type Article = 'der' | 'die' | 'das'

export interface Example {
  sentence: string
  translation: string
}

export interface Word {
  id: string
  german: string
  level: Level
  wordType: WordType
  translations: string[]
  article?: Article
  plural?: string
  pattern?: string
  tags: string[]
  example?: Example
  example2?: Example
  ipa?: string
  compound?: string
  captureId?: string
  cloze?: boolean
  collection?: string
}

export const RETENTIONS = [80, 90, 95] as const
export type Retention = (typeof RETENTIONS)[number]

export const RETENTION_LABEL: Record<Retention, string> = {
  80: 'Fewer',
  90: 'Balanced',
  95: 'More',
}

export interface StoredCard {
  wordId: string
  side?: 'de' | 'en'
  due: number
  stability: number
  difficulty: number
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  state: number
  last_review?: number
}

export interface ReviewLogRecord {
  id: string
  wordId: string
  rating: number
  previousState: number
  reviewedAt: number
  due: number
  scheduledDays: number
  stability: number
  difficulty: number
}

export const DIRECTIONS = ['de-en', 'en-de', 'mixed'] as const
export type Direction = (typeof DIRECTIONS)[number]

export const DIRECTION_LABEL: Record<Direction, string> = {
  'de-en': 'DE → EN',
  'en-de': 'EN → DE',
  mixed: 'Both',
}

export const REMINDER_HOURS = [7, 8, 9, 12, 17, 18, 19, 20, 21] as const

export const TOPICS = [
  { id: 'everyday', label: 'Everyday', tags: ['everyday', 'home', 'time', 'city', 'people'] },
  { id: 'food', label: 'Food', tags: ['food', 'shopping'] },
  { id: 'travel', label: 'Travel', tags: ['travel'] },
  { id: 'study', label: 'Study', tags: ['study'] },
  { id: 'work', label: 'Work', tags: ['work'] },
  { id: 'opinions', label: 'Opinions', tags: ['opinion', 'abstract'] },
  { id: 'grammar', label: 'Grammar', tags: ['grammar'] },
  { id: 'mine', label: 'Mine', tags: ['personal'] },
] as const

export type TopicId = (typeof TOPICS)[number]['id']

export interface Struggle {
  wordId: string
  label: string
  lapses: number
}

export interface WordClip {
  wordId: string
  audio?: Blob
  image?: Blob
}

export interface CaptureRecord {
  id: string
  sentence: string
  createdAt: number
  image?: Blob
}

export interface DayCount {
  label: string
  reviews: number
}

export interface Settings {
  id: 'settings'
  levels: Level[]
  dailyNewLimit: number
  dailyGoal: number
  direction: Direction
  reminders: boolean
  reminderHour: number
  speech: boolean
  topics: TopicId[]
  sessionSize: SessionSize
  retention: Retention
  collection: string
}

export interface PracticePlan {
  dueReviews: number
  newAvailable: number
  newWaiting: number
  practicedToday: number
  nextDue: number | null
  readyIds: string[]
  sessionIds: string[]
  remembered: number
  struggling: Struggle[]
  weakIds: string[]
  weak: Struggle[]
  days: DayCount[]
  collections: string[]
  streak: number
  weekReviews: number
  weekRecalled: number
  nextLabel: string | null
  nextId: string | null
  suggestion: TopicId | null
}

export const SETTINGS_ID = 'settings' as const
export const SESSION_SIZES = [5, 10, 20] as const
export type SessionSize = (typeof SESSION_SIZES)[number]

export const DEFAULT_NEW_LIMIT = 10
export const DEFAULT_GOAL = 15
export const SESSION_SIZE = 20
