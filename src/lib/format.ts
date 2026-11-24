import type { Word, WordType } from './types.ts'

export function seedId(level: string, wordType: string, german: string): string {
  const slug = german
    .trim()
    .toLowerCase()
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${level.toLowerCase()}-${wordType}-${slug || 'word'}`
}

export function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function formatGap(fromMs: number, toMs: number): string {
  const minutes = Math.max(0, Math.round((toMs - fromMs) / 60_000))
  if (minutes < 1) return '<1m'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d`
  const months = Math.round(days / 30)
  if (months < 24) return `${months}mo`
  return `${Math.round(days / 365)}y`
}

export function germanKey(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('de-DE')
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
}

export function headword(word: Word): string {
  if (word.wordType === 'noun' && word.article) return `${word.article} ${word.german}`
  return word.german
}

export function typeLabel(wordType: WordType): string {
  if (wordType === 'other') return 'word'
  return wordType
}

export function clampNewLimit(value: number): number {
  if (!Number.isFinite(value)) return 10
  return Math.min(30, Math.max(0, Math.round(value)))
}
