import Dexie, { type EntityTable } from 'dexie'
import { baseWordId, enCardId, includeInDirection, missingEnWordIds } from './cards.ts'
import { germanKey, headword, startOfLocalDay } from './format.ts'
import { parseImport } from './import.ts'
import { packById, wordsMissingFromPack } from './packs.ts'
import { summarizeProgress } from './practice.ts'
import { planPractice, type DeckCard } from './queue.ts'
import { emptyCard, storedFromCard } from './scheduler.ts'
import { withDefaults } from './settings.ts'
import { practiceStreak, suggestTopic, lastSevenDays, weekRecall, weekReviewCount } from './stats.ts'
import type { Card, Grade } from 'ts-fsrs'
import { State } from 'ts-fsrs'
import type { Level, PracticePlan, ReviewLogRecord, Settings, StoredCard, Word, CaptureRecord, WordClip } from './types.ts'
import { SETTINGS_ID } from './types.ts'
import { SEED_WORDS } from './vocab.ts'

interface PocketTables {
  words: EntityTable<Word, 'id'>
  cards: EntityTable<StoredCard, 'wordId'>
  logs: EntityTable<ReviewLogRecord, 'id'>
  settings: EntityTable<Settings, 'id'>
  captures: EntityTable<CaptureRecord, 'id'>
  clips: EntityTable<WordClip, 'wordId'>
}

export const db = new Dexie('pocketvoc') as Dexie & PocketTables

db.version(1).stores({
  words: 'id, level, german',
  cards: 'wordId, due, state',
  logs: 'id, wordId, reviewedAt, previousState',
  settings: 'id',
})

db.version(2).stores({
  words: 'id, level, german',
  cards: 'wordId, due, state',
  logs: 'id, wordId, reviewedAt, previousState',
  settings: 'id',
  captures: 'id',
})

db.version(3).stores({
  words: 'id, level, german',
  cards: 'wordId, due, state',
  logs: 'id, wordId, reviewedAt, previousState',
  settings: 'id',
  captures: 'id',
  clips: 'wordId',
})

export async function seedIfNeeded(now = new Date()): Promise<void> {
  const existing = new Set((await db.words.toCollection().primaryKeys()).map(String))
  const missing = SEED_WORDS.filter((word) => !existing.has(word.id))
  if (missing.length === 0) return
  const cards = missing.map((word) => storedFromCard(word.id, emptyCard(now)))
  await db.transaction('rw', db.words, db.cards, async () => {
    await db.words.bulkAdd(missing)
    await db.cards.bulkAdd(cards)
  })
}

export async function getSettings(): Promise<Settings | undefined> {
  const stored = await db.settings.get(SETTINGS_ID)
  if (!stored) return undefined
  return withDefaults(stored)
}

export async function saveSettings(settings: Settings): Promise<void> {
  await db.settings.put(withDefaults(settings))
}

export function defaultSettings(levels: Level[]): Settings {
  return withDefaults({ levels })
}

async function introducedToday(now: Date): Promise<number> {
  const start = startOfLocalDay(now)
  return db.logs
    .where('reviewedAt')
    .aboveOrEqual(start)
    .filter((log) => log.previousState === State.New)
    .count()
}

export async function loadPlan(now = new Date()): Promise<{ settings: Settings | undefined; plan: PracticePlan | null }> {
  const settings = await getSettings()
  if (!settings) return { settings, plan: null }
  if (settings.direction === 'mixed') await ensureBothDirections(now)
  const storedWords = await db.words.toArray()
  const collections = [...new Set(storedWords.flatMap((word) => (word.collection ? [word.collection] : [])))].sort((a, b) =>
    a.localeCompare(b, 'de'),
  )
  const words = settings.collection ? storedWords.filter((word) => word.collection === settings.collection) : storedWords
  const cards = (await db.cards.toArray()).filter((card) => includeInDirection(card, settings.direction))
  const byId = new Map(words.map((word) => [word.id, word]))
  const seedOrder = new Map(SEED_WORDS.map((word, index) => [word.id, index]))
  const deck: DeckCard[] = []
  for (const card of cards) {
    const word = byId.get(baseWordId(card.wordId))
    if (!word) continue
    deck.push({
      wordId: card.wordId,
      level: word.level,
      due: card.due,
      state: card.state,
      order: seedOrder.get(word.id) ?? 10_000,
      tags: word.tags,
    })
  }
  const start = startOfLocalDay(now)
  const [introduced, practicedToday, logs] = await Promise.all([
    introducedToday(now),
    db.logs.where('reviewedAt').aboveOrEqual(start).count(),
    db.logs.toArray(),
  ])
  const reviewedAt = logs.map((log) => log.reviewedAt)
  const labels = new Map(
    cards.flatMap((card) => {
      const word = byId.get(baseWordId(card.wordId))
      if (!word) return []
      const side = card.side ?? (card.wordId.endsWith(':en') ? 'en' : '')
      const label = side === 'en' ? `${headword(word)} · EN` : headword(word)
      return [[card.wordId, label] as const]
    }),
  )
  const progress = summarizeProgress(
    cards.flatMap((card) => {
      const word = byId.get(baseWordId(card.wordId))
      if (!word) return []
      return [
        {
          wordId: card.wordId,
          level: word.level,
          state: card.state,
          stability: card.stability,
          scheduledDays: card.scheduled_days,
          lapses: card.lapses,
          tags: word.tags,
        },
      ]
    }),
    labels,
    settings.levels,
    settings.topics,
  )
  const practice = planPractice({
    cards: deck,
    selected: settings.levels,
    now: now.getTime(),
    introducedToday: introduced,
    practicedToday,
    dailyNewLimit: settings.dailyNewLimit,
    topics: settings.topics,
    sessionSize: settings.sessionSize,
  })
  return {
    settings,
    plan: {
      ...practice,
      ...progress,
      streak: practiceStreak(reviewedAt, now),
      weekReviews: weekReviewCount(reviewedAt, now),
      weekRecalled: weekRecall(logs, now).recalled,
      days: lastSevenDays(reviewedAt, now),
      collections,
      nextLabel: practice.sessionIds[0] ? (labels.get(practice.sessionIds[0]) ?? null) : null,
      nextId: practice.sessionIds[0] ?? null,
      suggestion: suggestTopic(
        cards.flatMap((card) => {
          const word = byId.get(baseWordId(card.wordId))
          if (!word) return []
          return [{ level: word.level, lapses: card.lapses, tags: word.tags }]
        }),
        settings.levels,
        settings.topics,
      ),
    },
  }
}

export async function loadWord(cardId: string): Promise<{ word: Word; card: StoredCard } | null> {
  const word = await db.words.get(baseWordId(cardId))
  const card = await db.cards.get(cardId)
  if (!word || !card) return null
  return { word, card }
}

export async function applyReview(
  wordId: string,
  rating: Grade,
  now: Date,
  scheduled: Card,
): Promise<string> {
  const existing = await db.cards.get(wordId)
  if (!existing) throw new Error('That card is no longer on this phone.')
  const stored = storedFromCard(wordId, scheduled)
  const log: ReviewLogRecord = {
    id: crypto.randomUUID(),
    wordId,
    rating,
    previousState: existing.state,
    reviewedAt: now.getTime(),
    due: stored.due,
    scheduledDays: stored.scheduled_days,
    stability: stored.stability,
    difficulty: stored.difficulty,
  }
  await db.transaction('rw', db.cards, db.logs, async () => {
    await db.cards.put(stored)
    await db.logs.add(log)
  })
  return log.id
}

export async function revertReview(wordId: string, previous: StoredCard, logId: string): Promise<void> {
  const current = await db.cards.get(wordId)
  if (!current) throw new Error('That card is no longer on this phone.')
  await db.transaction('rw', db.cards, db.logs, async () => {
    await db.cards.put(previous)
    await db.logs.delete(logId)
  })
}

export async function listWords(): Promise<Word[]> {
  const words = await db.words.toArray()
  return words.sort((a, b) => a.level.localeCompare(b.level) || a.german.localeCompare(b.german, 'de'))
}

export async function ensureBothDirections(now = new Date()): Promise<void> {
  const words = await db.words.toArray()
  const cards = await db.cards.toArray()
  const cardIds = new Set(cards.map((card) => card.wordId))
  const missing = missingEnWordIds(
    words.map((word) => word.id),
    cardIds,
  ).map((wordId) => ({ ...storedFromCard(enCardId(wordId), emptyCard(now)), side: 'en' as const }))
  const unmarked = cards.filter((card) => !card.side && !card.wordId.endsWith(':en'))
  if (missing.length === 0 && unmarked.length === 0) return
  await db.transaction('rw', db.cards, async () => {
    for (const card of unmarked) await db.cards.put({ ...card, side: 'de' })
    if (missing.length > 0) await db.cards.bulkAdd(missing)
  })
}

export async function addWord(word: Word, now = new Date()): Promise<void> {
  const duplicate = await db.words
    .filter(
      (existing) =>
        existing.level === word.level &&
        existing.wordType === word.wordType &&
        existing.german.localeCompare(word.german, 'de', { sensitivity: 'accent' }) === 0,
    )
    .first()
  if (duplicate) throw new Error('That word is already in this level.')
  const settings = await getSettings()
  const primary = { ...storedFromCard(word.id, emptyCard(now)), ...(settings?.direction === 'mixed' ? { side: 'de' as const } : {}) }
  const cards =
    settings?.direction === 'mixed'
      ? [primary, { ...storedFromCard(enCardId(word.id), emptyCard(now)), side: 'en' as const }]
      : [primary]
  await db.transaction('rw', db.words, db.cards, async () => {
    await db.words.add(word)
    await db.cards.bulkAdd(cards)
  })
}

export async function addCapturedWords(
  pieces: readonly { german: string; translation: string; article?: Word['article'] }[],
  sentence: string,
  level: Level,
  image?: Blob,
  now = new Date(),
): Promise<{ added: number; skipped: number }> {
  const existing = new Set((await db.words.toArray()).map((word) => germanKey(word.german)))
  const captureId = crypto.randomUUID()
  const words: Word[] = []
  const cards: StoredCard[] = []
  let skipped = 0
  for (const piece of pieces) {
    const german = piece.german.trim()
    const translation = piece.translation.trim()
    if (!german || !translation || existing.has(germanKey(german))) {
      skipped += 1
      continue
    }
    existing.add(germanKey(german))
    const id = `user-${crypto.randomUUID()}`
    words.push({
      id,
      german,
      translations: [translation],
      level,
      wordType: piece.article ? 'noun' : 'other',
      tags: ['personal'],
      cloze: true,
      captureId,
      example: { sentence: sentence.trim(), translation: '' },
      ...(piece.article ? { article: piece.article } : {}),
    })
    cards.push(storedFromCard(id, emptyCard(now)))
  }
  if (words.length === 0) return { added: 0, skipped }
  await db.transaction('rw', db.words, db.cards, db.captures, async () => {
    await db.captures.add({
      id: captureId,
      sentence: sentence.trim(),
      createdAt: now.getTime(),
      ...(image ? { image } : {}),
    })
    await db.words.bulkAdd(words)
    await db.cards.bulkAdd(cards)
  })
  return { added: words.length, skipped }
}

export async function loadCapture(id: string): Promise<CaptureRecord | undefined> {
  return db.captures.get(id)
}

export async function addPack(packId: string, now = new Date()): Promise<{ added: number }> {
  const pack = packById(packId)
  if (!pack) throw new Error('That pack is not on this phone.')
  const existing = new Set((await db.words.toCollection().primaryKeys()).map(String))
  const missing = wordsMissingFromPack(pack, existing)
  if (missing.length === 0) return { added: 0 }
  const settings = await getSettings()
  const cards = missing.flatMap((word) => {
    const primary = {
      ...storedFromCard(word.id, emptyCard(now)),
      ...(settings?.direction === 'mixed' ? { side: 'de' as const } : {}),
    }
    return settings?.direction === 'mixed'
      ? [primary, { ...storedFromCard(enCardId(word.id), emptyCard(now)), side: 'en' as const }]
      : [primary]
  })
  await db.transaction('rw', db.words, db.cards, async () => {
    await db.words.bulkAdd(missing)
    await db.cards.bulkAdd(cards)
  })
  return { added: missing.length }
}

export async function updateWord(word: Word): Promise<void> {
  const existing = await db.words.get(word.id)
  if (!existing) throw new Error('That word is no longer on this phone.')
  const duplicate = await db.words
    .filter(
      (other) =>
        other.id !== word.id &&
        other.level === word.level &&
        other.wordType === word.wordType &&
        other.german.localeCompare(word.german, 'de', { sensitivity: 'accent' }) === 0,
    )
    .first()
  if (duplicate) throw new Error('That word is already in this level.')
  await db.words.put(word)
}

export async function deleteWord(id: string): Promise<void> {
  const base = baseWordId(id)
  const cardIds = [base, enCardId(base)]
  await db.transaction('rw', db.words, db.cards, db.logs, db.clips, async () => {
    await db.words.delete(base)
    await db.cards.bulkDelete(cardIds)
    await db.logs.where('wordId').anyOf(cardIds).delete()
    await db.clips.delete(base)
  })
}

export async function loadClip(wordId: string): Promise<WordClip | undefined> {
  return db.clips.get(baseWordId(wordId))
}

export async function saveClip(wordId: string, patch: { audio?: Blob; image?: Blob }): Promise<void> {
  const id = baseWordId(wordId)
  const current = await db.clips.get(id)
  await db.clips.put({ wordId: id, audio: current?.audio, image: current?.image, ...patch })
}

export async function exportBackup(): Promise<string> {
  const payload = {
    format: 'pocketvoc-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    words: await db.words.toArray(),
    cards: await db.cards.toArray(),
    logs: await db.logs.toArray(),
    settings: await getSettings(),
  }
  return JSON.stringify(payload, null, 2)
}

export async function importBackup(data: unknown, now = new Date()): Promise<{ words: number; skipped: number }> {
  const draft = parseImport(data)
  const knownCards = new Set((await db.cards.toCollection().primaryKeys()).map(String))
  const importedCardIds = new Set(draft.cards.map((card) => card.wordId))
  const freshCards = draft.words
    .filter((word) => !knownCards.has(word.id) && !importedCardIds.has(word.id))
    .map((word) => storedFromCard(word.id, emptyCard(now)))
  await db.transaction('rw', db.words, db.cards, db.logs, db.settings, async () => {
    await db.words.bulkPut(draft.words)
    if (draft.cards.length > 0) await db.cards.bulkPut(draft.cards)
    if (freshCards.length > 0) await db.cards.bulkPut(freshCards)
    if (draft.logs.length > 0) await db.logs.bulkPut(draft.logs)
    if (draft.settings) await saveSettings(draft.settings)
  })
  return { words: draft.words.length, skipped: draft.skipped }
}

export async function resetCard(wordId: string, now = new Date()): Promise<void> {
  const base = baseWordId(wordId)
  const ids = [base, enCardId(base)]
  await db.transaction('rw', db.cards, db.logs, async () => {
    for (const id of ids) {
      const card = await db.cards.get(id)
      if (!card) continue
      await db.cards.put({ ...storedFromCard(id, emptyCard(now)), ...(card.side ? { side: card.side } : {}) })
    }
    await db.logs.where('wordId').anyOf(ids).delete()
  })
}

export async function resetScheduling(now = new Date()): Promise<void> {
  const cards = await db.cards.toArray()
  const fresh = cards.map((card) => ({
    ...storedFromCard(card.wordId, emptyCard(now)),
    ...(card.side ? { side: card.side } : {}),
  }))
  await db.transaction('rw', db.cards, db.logs, async () => {
    await db.logs.clear()
    await db.cards.bulkPut(fresh)
  })
}
