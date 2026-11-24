import type { Word } from './types.ts'

const KNOWN_IPA: Record<string, string> = {
  Apfel: 'ˈapfl̩',
  Wasser: 'ˈvasɐ',
  Haus: 'haʊs',
  Brot: 'bʁoːt',
  Milch: 'mɪlç',
  Kind: 'kɪnt',
  Tag: 'taːk',
  Nacht: 'naxt',
  Stadt: 'ʃtat',
  Bahnhof: 'ˈbaːnhoːf',
}

const KNOWN_COMPOUNDS: Record<string, string> = {
  Bahnhof: 'Bahn + Hof',
  Haltestelle: 'Halt + Stelle',
}

export function ipaFor(word: Pick<Word, 'german' | 'ipa'>): string | undefined {
  const own = word.ipa?.trim()
  if (own) return own
  return KNOWN_IPA[word.german]
}

export function compoundFor(word: Pick<Word, 'german' | 'compound'>): string | undefined {
  const own = word.compound?.trim()
  if (own) return own
  return KNOWN_COMPOUNDS[word.german]
}
