import { describe, expect, it } from 'vitest'
import { createEmptyCard, Rating, State } from 'ts-fsrs'
import { answersMatch, promptForCheck, wordChecks } from './checks.ts'
import { PACKS, wordsMissingFromPack } from './packs.ts'
import { articleWords, levelReadout, levelSample, patternWords, suggestedLevels } from './drills.ts'
import { LATER_NOTES } from './later.ts'
import { NUDGE_CARD_KEY, readNudgeCard, reminderBody } from './device.ts'
import { compoundFor, ipaFor } from './shape.ts'
import { parseTable } from './table.ts'
import { clozeSentence, splitSentence } from './sentence.ts'
import { SEED_WORDS } from './vocab.ts'
import { includeInDirection, missingEnWordIds } from './cards.ts'
import { formatGap, germanKey, seedId } from './format.ts'
import { parseImport } from './import.ts'
import { germanToSpeak, promptSide, summarizeProgress } from './practice.ts'
import { planPractice } from './queue.ts'
import { clampGoal, cleanTopics, retentionOf, sessionSizeOf, withDefaults } from './settings.ts'
import { lastSevenDays, practiceStreak, suggestTopic, weekRecall, weekReviewCount } from './stats.ts'
import { queueAfterUndo } from './undo.ts'
import { previewRatings, shouldRequeue } from './scheduler.ts'
import type { DeckCard } from './queue.ts'

describe('formatGap', () => {
  const from = Date.parse('2026-11-23T12:00:00Z')

  it('labels minutes, hours, and days', () => {
    expect(formatGap(from, from + 20_000)).toBe('<1m')
    expect(formatGap(from, from + 10 * 60_000)).toBe('10m')
    expect(formatGap(from, from + 3 * 60 * 60_000)).toBe('3h')
    expect(formatGap(from, from + 4 * 24 * 60 * 60_000)).toBe('4d')
  })
})

describe('seed ids', () => {
  it('keeps case-distinct German words apart', () => {
    expect(seedId('A1', 'adverb', 'morgen')).toBe('a1-adverb-morgen')
    expect(seedId('A1', 'noun', 'Morgen')).toBe('a1-noun-morgen')
    expect(seedId('B1', 'noun', 'Entscheidung')).toBe('b1-noun-entscheidung')
  })
})

describe('FSRS ratings', () => {
  it('schedules a forgotten new card sooner than a confident one', () => {
    const now = new Date('2026-11-23T12:00:00Z')
    const card = createEmptyCard(now)
    const preview = previewRatings(card, now, false)
    const again = preview[Rating.Again]
    const hard = preview[Rating.Hard]
    const good = preview[Rating.Good]
    const easy = preview[Rating.Easy]

    expect(again.card.due.getTime()).toBeLessThan(hard.card.due.getTime())
    expect(hard.card.due.getTime()).toBeLessThan(good.card.due.getTime())
    expect(good.card.due.getTime()).toBeLessThan(easy.card.due.getTime())
    expect(again.log.state).toBe(State.New)
    expect(again.card.state).toBe(State.Learning)
    expect(easy.card.state).toBe(State.Review)
    expect(good.card.reps).toBe(1)
    expect(again.card.lapses).toBeGreaterThanOrEqual(0)
  })
})

describe('session requeue', () => {
  const now = Date.parse('2026-11-23T12:00:00Z')

  it('brings an Again card back inside the same short session', () => {
    expect(shouldRequeue(Rating.Again, now + 60_000, now, 0)).toBe(true)
    expect(shouldRequeue(Rating.Again, now + 60_000, now, 2)).toBe(false)
    expect(shouldRequeue(Rating.Good, now + 60_000, now, 0)).toBe(false)
  })
})

describe('practice plan', () => {
  const now = Date.parse('2026-11-23T12:00:00Z')
  const cards: DeckCard[] = [
    { wordId: 'due', level: 'A1', due: now - 1000, state: State.Review, order: 4 },
    { wordId: 'learning', level: 'A1', due: now - 500, state: State.Learning, order: 5 },
    { wordId: 'later', level: 'A1', due: now + 3_600_000, state: State.Review, order: 6 },
    { wordId: 'new-z', level: 'A1', due: now, state: State.New, order: 1 },
    { wordId: 'new-a', level: 'A1', due: now, state: State.New, order: 2 },
    { wordId: 'b1', level: 'B1', due: now - 1000, state: State.Review, order: 0 },
  ]

  it('puts due learning first, then reviews, then a capped set of new cards', () => {
    const plan = planPractice({
      cards,
      selected: ['A1'],
      now,
      introducedToday: 0,
      practicedToday: 2,
      dailyNewLimit: 1,
      sessionSize: 20,
    })
    expect(plan.readyIds).toEqual(['learning', 'due', 'new-z'])
    expect(plan.dueReviews).toBe(2)
    expect(plan.newAvailable).toBe(1)
    expect(plan.newWaiting).toBe(1)
    expect(plan.nextDue).toBe(now + 3_600_000)
    expect(plan.practicedToday).toBe(2)
  })

  it('ignores levels that are switched off', () => {
    const plan = planPractice({
      cards,
      selected: ['B1'],
      now,
      introducedToday: 0,
      practicedToday: 0,
      dailyNewLimit: 10,
    })
    expect(plan.readyIds).toEqual(['b1'])
  })

  it('keeps only cards in the chosen topics', () => {
    const tagged: DeckCard[] = [
      { wordId: 'bread', level: 'A1', due: now, state: State.New, order: 2, tags: ['food'] },
      { wordId: 'station', level: 'A1', due: now - 1000, state: State.Review, order: 1, tags: ['travel'] },
      { wordId: 'mine', level: 'A1', due: now, state: State.New, order: 3, tags: ['personal'] },
    ]
    const food = planPractice({
      cards: tagged,
      selected: ['A1'],
      now,
      introducedToday: 0,
      practicedToday: 0,
      dailyNewLimit: 10,
      topics: ['food'],
    })
    expect(food.readyIds).toEqual(['bread'])
    const all = planPractice({
      cards: tagged,
      selected: ['A1'],
      now,
      introducedToday: 0,
      practicedToday: 0,
      dailyNewLimit: 10,
      topics: [],
    })
    expect(all.readyIds).toEqual(['station', 'bread', 'mine'])
  })
})

describe('import', () => {
  it('reads a plain word list and a backup', () => {
    const list = parseImport([
      { german: 'Fenster', translation: 'window', level: 'A1', wordType: 'noun', article: 'das' },
      { german: '' },
    ])
    expect(list.words).toHaveLength(1)
    expect(list.words[0]?.id).toBe('a1-noun-fenster')
    expect(list.words[0]?.article).toBe('das')
    expect(list.skipped).toBe(1)

    const backup = parseImport({
      format: 'pocketvoc-backup',
      words: list.words,
      cards: [
        {
          wordId: list.words[0]!.id,
          due: 1,
          stability: 1,
          difficulty: 5,
          elapsed_days: 0,
          scheduled_days: 1,
          learning_steps: 0,
          reps: 1,
          lapses: 0,
          state: 2,
        },
      ],
      logs: [],
      settings: { id: 'settings', levels: ['A1', 'A2'], dailyNewLimit: 15 },
    })
    expect(backup.cards).toHaveLength(1)
    expect(backup.settings?.dailyNewLimit).toBe(15)
    expect(backup.settings?.direction).toBe('de-en')
    expect(backup.settings?.dailyGoal).toBe(15)
  })
})

describe('practice settings', () => {
  it('keeps a fixed direction and splits mixed cards in a stable way', () => {
    expect(promptSide('a1-noun-apfel', 'de-en')).toBe('de')
    expect(promptSide('a1-noun-apfel', 'en-de')).toBe('en')
    expect(promptSide('a1-noun-apfel', 'mixed')).toBe(promptSide('a1-noun-apfel', 'mixed'))
    const sides = ['a1-noun-apfel', 'a1-verb-gehen', 'b1-verb-vermeiden', 'b2-noun-auffassung', 'a2-noun-termin'].map(
      (id) => promptSide(id, 'mixed'),
    )
    expect(new Set(sides).size).toBe(2)
  })

  it('fills older saved settings', () => {
    expect(withDefaults({ levels: ['B1'], dailyNewLimit: 20 })).toMatchObject({
      levels: ['B1'],
      dailyNewLimit: 20,
      dailyGoal: 15,
      direction: 'de-en',
      reminders: false,
      speech: true,
    })
    expect(clampGoal(3)).toBe(5)
    expect(clampGoal(50)).toBe(50)
    expect(clampGoal(47)).toBe(45)
    expect(cleanTopics(['food', 'nope', 'study'])).toEqual(['food', 'study'])
    expect(withDefaults({ levels: ['A1'] }).topics).toEqual([])
    expect(sessionSizeOf(10)).toBe(10)
    expect(sessionSizeOf(7)).toBe(20)
    expect(withDefaults({ levels: ['A1'] }).sessionSize).toBe(20)
    expect(retentionOf(95)).toBe(95)
    expect(retentionOf(70)).toBe(90)
    expect(withDefaults({ levels: ['A1'] }).retention).toBe(90)
  })

  it('counts a week-long gap as sticking and repeated lapses as needs work', () => {
    const progress = summarizeProgress(
      [
        { wordId: 'kept', level: 'A1', state: State.Review, stability: 12, scheduledDays: 10, lapses: 1 },
        { wordId: 'short', level: 'A1', state: State.Review, stability: 2, scheduledDays: 2, lapses: 0 },
        { wordId: 'again', level: 'A1', state: State.Relearning, stability: 1, scheduledDays: 0, lapses: 3 },
        { wordId: 'other', level: 'B2', state: State.Relearning, stability: 1, scheduledDays: 0, lapses: 4 },
      ],
      new Map([
        ['kept', 'der Apfel'],
        ['again', 'gut'],
        ['other', 'die Auffassung'],
      ]),
      ['A1'],
    )
    expect(progress.remembered).toBe(1)
    expect(progress.struggling.map((item) => item.label)).toEqual(['gut'])
    expect(progress.weakIds).toEqual(['again'])
  })
})

describe('practice history', () => {
  const monday = new Date(2026, 10, 23, 9, 0, 0)

  it('counts a streak through today and keeps yesterday alive', () => {
    const sunday = new Date(2026, 10, 22, 18, 0, 0).getTime()
    const saturday = new Date(2026, 10, 21, 18, 0, 0).getTime()
    expect(practiceStreak([saturday, sunday, monday.getTime()], monday)).toBe(3)
    expect(practiceStreak([saturday, sunday], monday)).toBe(2)
    expect(practiceStreak([saturday], monday)).toBe(0)
  })

  it('counts reviews since Monday', () => {
    const lastSunday = new Date(2026, 10, 22, 23, 0, 0).getTime()
    expect(weekReviewCount([lastSunday, monday.getTime(), monday.getTime()], monday)).toBe(2)
  })

  it('counts a recall as anything except Again', () => {
    const lastSunday = new Date(2026, 10, 22, 23, 0, 0).getTime()
    const recall = weekRecall(
      [
        { reviewedAt: lastSunday, rating: 1 },
        { reviewedAt: monday.getTime(), rating: 1 },
        { reviewedAt: monday.getTime(), rating: 3 },
      ],
      monday,
    )
    expect(recall).toEqual({ total: 2, recalled: 1 })
  })

  it('points at the topic with the most lapses', () => {
    const cards = [
      { level: 'A1' as const, lapses: 3, tags: ['food'] },
      { level: 'A1' as const, lapses: 1, tags: ['travel'] },
      { level: 'B2' as const, lapses: 5, tags: ['work'] },
    ]
    expect(suggestTopic(cards, ['A1'])).toBe('food')
    expect(suggestTopic(cards, ['A1'], ['food'])).toBeNull()
  })
})

describe('undo', () => {
  it('removes the Again card that was put back in the queue', () => {
    expect(queueAfterUndo(['apfel', 'brot', 'haus', 'apfel'], { wordId: 'apfel', requeuedAt: 3 })).toEqual([
      'apfel',
      'brot',
      'haus',
    ])
    expect(queueAfterUndo(['apfel', 'brot'], { wordId: 'apfel', requeuedAt: null })).toEqual(['apfel', 'brot'])
  })
})

describe('card checks', () => {
  const apple = {
    id: 'a1-noun-apfel',
    german: 'Apfel',
    level: 'A1' as const,
    wordType: 'noun' as const,
    translations: ['apple'],
    article: 'der' as const,
    plural: 'die Äpfel',
    tags: [],
  }

  it('asks for the article, the plural, and a pattern when they exist', () => {
    expect(wordChecks(apple).map((check) => check.kind)).toEqual(['article', 'plural'])
    expect(wordChecks({ ...apple, wordType: 'verb', pattern: 'etwas essen' }).map((check) => check.kind)).toEqual([
      'pattern',
    ])
  })

  it('hides the article until it has been answered', () => {
    expect(promptForCheck(apple, 'de', 'article')).toBe('Apfel')
    expect(promptForCheck(apple, 'de', 'plural')).toBe('der Apfel')
    expect(promptForCheck(apple, 'en', 'article')).toBe('apple')
  })

  it('accepts a plural with or without its article', () => {
    expect(answersMatch('article', 'der', 'die')).toBe(false)
    expect(answersMatch('article', 'der', 'der')).toBe(true)
    expect(answersMatch('plural', 'die Äpfel', 'Äpfel')).toBe(true)
    expect(answersMatch('plural', 'die Äpfel', 'Apfel')).toBe(false)
    expect(answersMatch('pattern', 'Ich heiße …', 'ich heiße')).toBe(true)
    expect(answersMatch('pattern', 'etwas essen', '')).toBe(false)
  })
})

describe('direction cards', () => {
  it('keeps one schedule until Both is chosen', () => {
    const legacy = { wordId: 'apfel' }
    const english = { wordId: 'apfel:en', side: 'en' as const }
    expect(includeInDirection(legacy, 'de-en')).toBe(true)
    expect(includeInDirection(english, 'de-en')).toBe(false)
    expect(includeInDirection(legacy, 'en-de')).toBe(true)
    expect(includeInDirection({ wordId: 'apfel', side: 'de' }, 'en-de')).toBe(false)
    expect(includeInDirection(english, 'mixed')).toBe(true)
    expect(missingEnWordIds(['apfel', 'brot'], new Set(['apfel:en']))).toEqual(['brot'])
  })
})

describe('seven days', () => {
  it('counts reviews on each of the last seven local days', () => {
    const tuesday = new Date(2026, 10, 24, 15)
    const days = lastSevenDays([tuesday.getTime()], tuesday)
    expect(days).toHaveLength(7)
    expect(days[6]?.reviews).toBe(1)
    expect(days[5]?.reviews).toBe(0)
    expect(germanKey('Äpfel')).toBe('aepfel')
  })
})

describe('sentences', () => {
  it('keeps compounds whole and attaches the article', () => {
    expect(splitSentence('Der Apfel ist süß, und das Brot liegt hier.')).toEqual([
      { german: 'Apfel', article: 'der' },
      { german: 'süß' },
      { german: 'Brot', article: 'das' },
      { german: 'liegt' },
    ])
    expect(clozeSentence('Der Apfel ist süß.', 'Apfel')).toBe('Der ____ ist süß.')
  })
})

describe('packs', () => {
  it('adds words that are not already in the built-in deck', () => {
    const seed = new Set(SEED_WORDS.map((word) => word.id))
    for (const pack of PACKS) {
      expect(pack.words.length).toBeGreaterThanOrEqual(20)
      expect(new Set(pack.words.map((word) => word.id)).size).toBe(pack.words.length)
      const clash = pack.words.filter((word) => seed.has(word.id)).map((word) => word.german)
      expect(clash).toEqual([])
      expect(wordsMissingFromPack(pack, seed)).toHaveLength(pack.words.length)
    }
  })
})

describe('bringing words in', () => {
  it('reads a spreadsheet and an Anki text file', () => {
    expect(parseTable('german,translation,level\nApfel,apple,A1')).toEqual([
      { german: 'Apfel', translation: 'apple', level: 'A1' },
    ])
    expect(parseTable('#separator:tab\nfront\tback\nHaus\thouse')).toEqual([{ german: 'Haus', translation: 'house' }])
    expect(parseTable('')).toEqual([])
  })

  it('keeps an empty collection until one is chosen', () => {
    expect(withDefaults({ levels: ['A1'] }).collection).toBe('')
    expect(withDefaults({ levels: ['A1'], collection: ' Café ' }).collection).toBe('Café')
  })
})

describe('sound and shape', () => {
  it('shows IPA and compound parts only when they are known', () => {
    expect(ipaFor({ german: 'Haus' })).toBe('haʊs')
    expect(ipaFor({ german: 'Haus', ipa: 'haʊs' })).toBe('haʊs')
    expect(ipaFor({ german: 'Fenster' })).toBeUndefined()
    expect(compoundFor({ german: 'Bahnhof' })).toBe('Bahn + Hof')
    expect(compoundFor({ german: 'Haus' })).toBeUndefined()
  })
})

describe('drills', () => {
  it('keeps article and pattern rounds off the schedule and names one waiting card', () => {
    const nouns = [
      { id: 'a', german: 'Haus', level: 'A1' as const, wordType: 'noun' as const, translations: ['house'], tags: [], article: 'das' as const },
      { id: 'b', german: 'gehen', level: 'A1' as const, wordType: 'verb' as const, translations: ['go'], tags: [], pattern: 'nach Hause gehen' },
    ]
    expect(articleWords(nouns).map((word) => word.german)).toEqual(['Haus'])
    expect(patternWords(nouns).map((word) => word.german)).toEqual(['gehen'])
    expect(levelSample(nouns, 2)).toHaveLength(2)
    expect(levelReadout(3, 4)).toContain('not a placement certificate')
    expect(
      suggestedLevels([
        { level: 'A1', known: true },
        { level: 'A1', known: true },
        { level: 'A2', known: false },
        { level: 'A2', known: false },
      ]),
    ).toEqual(['A1', 'A2'])
    expect(suggestedLevels([{ level: 'A1', known: false }])).toEqual(['A1'])
    expect(reminderBody(4, 'das Haus')).toBe('das Haus is waiting.')
    expect(reminderBody(4, null)).toBe('4 German cards are waiting.')
    const memory = new Map<string, string>()
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      removeItem: (key: string) => memory.delete(key),
    }
    expect(readNudgeCard(storage)).toBeNull()
    memory.set(NUDGE_CARD_KEY, 'haus')
    expect(readNudgeCard(storage)).toBe('haus')
    expect(readNudgeCard(storage)).toBeNull()
  })
})

describe('other devices', () => {
  it('states the limits without pretending they already work', () => {
    expect(LATER_NOTES.join(' ')).toContain('Mac')
    expect(LATER_NOTES.join(' ')).toContain('JSON backup')
    expect(LATER_NOTES.join(' ')).toContain('marked as generated')
  })
})

describe('spoken german', () => {
  it('reads the headword and the example', () => {
    expect(
      germanToSpeak({
        id: 'a1-noun-apfel',
        german: 'Apfel',
        level: 'A1',
        wordType: 'noun',
        translations: ['apple'],
        article: 'der',
        tags: [],
        example: { sentence: 'Der Apfel ist süß.', translation: 'The apple is sweet.' },
      }),
    ).toBe('der Apfel. Der Apfel ist süß.')
  })
})
