import type { Level, Word } from './types.ts'
import { LEVELS } from './types.ts'

export function articleWords(words: readonly Word[]): Word[] {
  return words.filter((word) => word.wordType === 'noun' && word.article)
}

export function patternWords(words: readonly Word[]): Word[] {
  return words.filter((word) => word.pattern?.trim())
}

export function levelSample(words: readonly Word[], size = 2): Word[] {
  const picked: Word[] = []
  for (const level of LEVELS) {
    const group = words.filter((word) => word.level === level)
    picked.push(...group.slice(0, size))
  }
  return picked
}

export function levelReadout(known: number, asked: number): string {
  if (asked === 0) return 'No words were in this check.'
  return `You marked ${known} of ${asked} as known. This is a rough check, not a placement certificate.`
}

export function suggestedLevels(results: readonly { level: Level; known: boolean }[]): Level[] {
  const picked: Level[] = []
  for (const level of LEVELS) {
    const asked = results.filter((item) => item.level === level)
    if (asked.length === 0) continue
    picked.push(level)
    const known = asked.filter((item) => item.known).length
    if (known / asked.length < 0.5) break
  }
  return picked.length > 0 ? picked : ['A1']
}
