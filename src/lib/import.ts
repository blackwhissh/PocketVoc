import { seedId } from './format.ts'
import { isDirection, withDefaults } from './settings.ts'
import type { Level, ReviewLogRecord, Settings, StoredCard, Word, WordType } from './types.ts'
import { LEVELS, WORD_TYPES } from './types.ts'

export interface ImportDraft {
  words: Word[]
  cards: StoredCard[]
  logs: ReviewLogRecord[]
  settings?: Settings
  skipped: number
}

const ARTICLES = new Set(['der', 'die', 'das'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isLevel(value: string): value is Level {
  return (LEVELS as readonly string[]).includes(value)
}

function isWordType(value: string): value is WordType {
  return (WORD_TYPES as readonly string[]).includes(value)
}

function asWord(value: unknown): Word | null {
  if (!isRecord(value)) return null
  if (typeof value.german !== 'string' || value.german.trim() === '') return null
  if (typeof value.level !== 'string' || !isLevel(value.level)) return null
  const wordType = typeof value.wordType === 'string' && isWordType(value.wordType) ? value.wordType : 'other'
  const translations = Array.isArray(value.translations)
    ? value.translations.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : typeof value.translation === 'string' && value.translation.trim() !== ''
      ? [value.translation.trim()]
      : []
  if (translations.length === 0) return null
  const article =
    typeof value.article === 'string' && ARTICLES.has(value.article) ? (value.article as Word['article']) : undefined
  const example = isRecord(value.example)
    ? {
        sentence: typeof value.example.sentence === 'string' ? value.example.sentence.trim() : '',
        translation: typeof value.example.translation === 'string' ? value.example.translation.trim() : '',
      }
    : typeof value.example === 'string'
      ? {
          sentence: value.example.trim(),
          translation: typeof value.exampleTranslation === 'string' ? value.exampleTranslation.trim() : '',
        }
      : undefined
  const id =
    typeof value.id === 'string' && value.id.trim() !== ''
      ? value.id.trim()
      : seedId(value.level, wordType, value.german)
  return {
    id,
    german: value.german.trim(),
    level: value.level,
    wordType,
    translations,
    tags: Array.isArray(value.tags) ? value.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    ...(article ? { article } : {}),
    ...(typeof value.plural === 'string' && value.plural.trim() !== '' ? { plural: value.plural.trim() } : {}),
    ...(typeof value.pattern === 'string' && value.pattern.trim() !== '' ? { pattern: value.pattern.trim() } : {}),
    ...(example && example.sentence !== '' ? { example } : {}),
    ...(typeof value.example2 === 'object' && value.example2 !== null && !Array.isArray(value.example2)
      ? (() => {
          const second = value.example2 as Record<string, unknown>
          const sentence = typeof second.sentence === 'string' ? second.sentence.trim() : ''
          const translation = typeof second.translation === 'string' ? second.translation.trim() : ''
          return sentence ? { example2: { sentence, translation } } : {}
        })()
      : {}),
    ...(typeof value.ipa === 'string' && value.ipa.trim() !== '' ? { ipa: value.ipa.trim() } : {}),
    ...(typeof value.compound === 'string' && value.compound.trim() !== '' ? { compound: value.compound.trim() } : {}),
    ...(typeof value.collection === 'string' && value.collection.trim() !== ''
      ? { collection: value.collection.trim() }
      : {}),
  }
}

function asCard(value: unknown): StoredCard | null {
  if (!isRecord(value)) return null
  if (typeof value.wordId !== 'string') return null
  if (typeof value.due !== 'number' || typeof value.state !== 'number') return null
  if (typeof value.stability !== 'number' || typeof value.difficulty !== 'number') return null
  return {
    wordId: value.wordId,
    due: value.due,
    stability: value.stability,
    difficulty: value.difficulty,
    elapsed_days: typeof value.elapsed_days === 'number' ? value.elapsed_days : 0,
    scheduled_days: typeof value.scheduled_days === 'number' ? value.scheduled_days : 0,
    learning_steps: typeof value.learning_steps === 'number' ? value.learning_steps : 0,
    reps: typeof value.reps === 'number' ? value.reps : 0,
    lapses: typeof value.lapses === 'number' ? value.lapses : 0,
    state: value.state,
    ...(typeof value.last_review === 'number' ? { last_review: value.last_review } : {}),
    ...(value.side === 'de' || value.side === 'en' ? { side: value.side } : {}),
  }
}

function asLog(value: unknown): ReviewLogRecord | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || typeof value.wordId !== 'string') return null
  if (typeof value.rating !== 'number' || typeof value.reviewedAt !== 'number') return null
  return {
    id: value.id,
    wordId: value.wordId,
    rating: value.rating,
    previousState: typeof value.previousState === 'number' ? value.previousState : 0,
    reviewedAt: value.reviewedAt,
    due: typeof value.due === 'number' ? value.due : value.reviewedAt,
    scheduledDays: typeof value.scheduledDays === 'number' ? value.scheduledDays : 0,
    stability: typeof value.stability === 'number' ? value.stability : 0,
    difficulty: typeof value.difficulty === 'number' ? value.difficulty : 0,
  }
}

function asSettings(value: unknown): Settings | undefined {
  if (!isRecord(value)) return undefined
  if (!Array.isArray(value.levels)) return undefined
  const levels = value.levels.filter((level): level is Level => typeof level === 'string' && isLevel(level))
  if (levels.length === 0) return undefined
  return withDefaults({
    levels,
    ...(typeof value.dailyNewLimit === 'number' ? { dailyNewLimit: value.dailyNewLimit } : {}),
    ...(typeof value.dailyGoal === 'number' ? { dailyGoal: value.dailyGoal } : {}),
    ...(isDirection(value.direction) ? { direction: value.direction } : {}),
    reminders: value.reminders === true,
    ...(typeof value.reminderHour === 'number' ? { reminderHour: value.reminderHour } : {}),
    ...(typeof value.speech === 'boolean' ? { speech: value.speech } : {}),
    ...(Array.isArray(value.topics)
      ? { topics: value.topics.filter((topic): topic is string => typeof topic === 'string') }
      : {}),
    ...(typeof value.sessionSize === 'number' ? { sessionSize: value.sessionSize } : {}),
    ...(typeof value.retention === 'number' ? { retention: value.retention } : {}),
    ...(typeof value.collection === 'string' ? { collection: value.collection } : {}),
  })
}

export function parseImport(data: unknown): ImportDraft {
  const rows = Array.isArray(data)
    ? data
    : isRecord(data) && Array.isArray(data.words)
      ? data.words
      : null
  if (!rows) throw new Error('Use a list of words, or a Pocket backup file.')

  const words: Word[] = []
  let skipped = 0
  for (const row of rows) {
    const word = asWord(row)
    if (word) words.push(word)
    else skipped += 1
  }
  if (words.length === 0) throw new Error('No usable words were found in that file.')

  const cards: StoredCard[] = []
  const logs: ReviewLogRecord[] = []
  let settings: Settings | undefined
  if (isRecord(data) && data.format === 'pocketvoc-backup') {
    if (Array.isArray(data.cards)) {
      for (const row of data.cards) {
        const card = asCard(row)
        if (card) cards.push(card)
      }
    }
    if (Array.isArray(data.logs)) {
      for (const row of data.logs) {
        const log = asLog(row)
        if (log) logs.push(log)
      }
    }
    settings = asSettings(data.settings)
  }

  return { words, cards, logs, skipped, ...(settings ? { settings } : {}) }
}
