import { seedId } from './format.ts'
import type { Article, Level, Word, WordType } from './types.ts'

function packWord(
  level: Level,
  wordType: WordType,
  german: string,
  translation: string,
  extra: { article?: Article; plural?: string; pattern?: string; tags?: string[]; sentence?: string; sentenceEn?: string } = {},
): Word {
  return {
    id: seedId(level, wordType, german),
    level,
    wordType,
    german,
    translations: [translation],
    tags: extra.tags ?? [],
    ...(extra.article ? { article: extra.article } : {}),
    ...(extra.plural ? { plural: extra.plural } : {}),
    ...(extra.pattern ? { pattern: extra.pattern } : {}),
    ...(extra.sentence ? { example: { sentence: extra.sentence, translation: extra.sentenceEn ?? '' } } : {}),
  }
}

export interface WordPack {
  id: string
  title: string
  blurb: string
  words: Word[]
}

export const PACKS: readonly WordPack[] = [
  {
    id: 'cafe',
    title: 'Café',
    blurb: 'About 25 words for ordering, paying, and sitting down.',
    words: [
      packWord('A1', 'noun', 'Rechnung', 'bill', { article: 'die', plural: 'die Rechnungen', tags: ['food'], sentence: 'Die Rechnung, bitte.', sentenceEn: 'The bill, please.' }),
      packWord('A1', 'noun', 'Kellner', 'waiter', { article: 'der', plural: 'die Kellner', tags: ['food', 'people'] }),
      packWord('A1', 'noun', 'Speisekarte', 'menu', { article: 'die', plural: 'die Speisekarten', tags: ['food'] }),
      packWord('A1', 'noun', 'Gabel', 'fork', { article: 'die', plural: 'die Gabeln', tags: ['food'] }),
      packWord('A1', 'noun', 'Messer', 'knife', { article: 'das', plural: 'die Messer', tags: ['food'] }),
      packWord('A1', 'noun', 'Löffel', 'spoon', { article: 'der', plural: 'die Löffel', tags: ['food'] }),
      packWord('A1', 'noun', 'Serviette', 'napkin', { article: 'die', plural: 'die Servietten', tags: ['food'] }),
      packWord('A2', 'noun', 'Vorspeise', 'starter', { article: 'die', plural: 'die Vorspeisen', tags: ['food'] }),
      packWord('A2', 'noun', 'Hauptgericht', 'main course', { article: 'das', plural: 'die Hauptgerichte', tags: ['food'] }),
      packWord('A2', 'noun', 'Nachtisch', 'dessert', { article: 'der', plural: 'die Nachtische', tags: ['food'] }),
      packWord('A1', 'noun', 'Trinkgeld', 'tip', { article: 'das', tags: ['food'] }),
      packWord('A2', 'noun', 'Terrasse', 'terrace', { article: 'die', plural: 'die Terrassen', tags: ['food', 'city'] }),
      packWord('A1', 'noun', 'Bestellung', 'order', { article: 'die', plural: 'die Bestellungen', tags: ['food'] }),
      packWord('A1', 'noun', 'Getränk', 'drink', { article: 'das', plural: 'die Getränke', tags: ['food'] }),
      packWord('A1', 'noun', 'Mineralwasser', 'mineral water', { article: 'das', tags: ['food'] }),
      packWord('A1', 'noun', 'Saft', 'juice', { article: 'der', plural: 'die Säfte', tags: ['food'] }),
      packWord('A1', 'noun', 'Salz', 'salt', { article: 'das', tags: ['food'] }),
      packWord('A1', 'noun', 'Pfeffer', 'pepper', { article: 'der', tags: ['food'] }),
      packWord('A1', 'verb', 'bestellen', 'to order', { tags: ['food'], pattern: 'etwas bestellen' }),
      packWord('A1', 'verb', 'bezahlen', 'to pay', { tags: ['food', 'shopping'], pattern: 'die Rechnung bezahlen' }),
      packWord('A2', 'noun', 'Wechselgeld', 'change', { article: 'das', tags: ['food', 'shopping'] }),
      packWord('A1', 'noun', 'Suppe', 'soup', { article: 'die', plural: 'die Suppen', tags: ['food'] }),
      packWord('A1', 'noun', 'Salat', 'salad', { article: 'der', plural: 'die Salate', tags: ['food'] }),
      packWord('A1', 'noun', 'Eis', 'ice cream', { article: 'das', tags: ['food'] }),
      packWord('A2', 'noun', 'Gast', 'guest', { article: 'der', plural: 'die Gäste', tags: ['food', 'people'] }),
    ],
  },
  {
    id: 'grammar',
    title: 'Grammar',
    blurb: 'Connectors and short patterns, tagged Grammar.',
    words: [
      packWord('A2', 'other', 'weil', 'because', { tags: ['grammar'], pattern: 'weil er später kommt', sentence: 'Ich bleibe, weil es regnet.', sentenceEn: 'I am staying because it is raining.' }),
      packWord('B1', 'other', 'obwohl', 'although', { tags: ['grammar'], pattern: 'obwohl es regnet' }),
      packWord('A2', 'other', 'dass', 'that', { tags: ['grammar'], pattern: 'dass sie kommt' }),
      packWord('A2', 'other', 'wenn', 'if / when', { tags: ['grammar'], pattern: 'wenn ich Zeit habe' }),
      packWord('B1', 'other', 'nachdem', 'after', { tags: ['grammar'], pattern: 'nachdem er gegessen hat' }),
      packWord('A2', 'other', 'bevor', 'before', { tags: ['grammar'], pattern: 'bevor wir gehen' }),
      packWord('B1', 'other', 'damit', 'so that', { tags: ['grammar'], pattern: 'damit du es siehst' }),
      packWord('B1', 'adverb', 'trotzdem', 'nevertheless', { tags: ['grammar'] }),
      packWord('A2', 'adverb', 'deshalb', 'therefore', { tags: ['grammar'] }),
      packWord('A2', 'adverb', 'außerdem', 'besides', { tags: ['grammar'] }),
      packWord('B1', 'other', 'sowohl', 'both / as well', { tags: ['grammar'], pattern: 'sowohl … als auch' }),
      packWord('B1', 'other', 'weder', 'neither', { tags: ['grammar'], pattern: 'weder … noch' }),
      packWord('B1', 'other', 'sobald', 'as soon as', { tags: ['grammar'], pattern: 'sobald er anruft' }),
      packWord('A2', 'other', 'falls', 'in case', { tags: ['grammar'], pattern: 'falls du kommst' }),
      packWord('B1', 'other', 'indem', 'by (doing)', { tags: ['grammar'], pattern: 'indem man übt' }),
      packWord('A2', 'other', 'während', 'while / during', { tags: ['grammar'], pattern: 'während des Essens' }),
      packWord('B1', 'other', 'seitdem', 'since (then)', { tags: ['grammar'], pattern: 'seitdem sie hier wohnt' }),
      packWord('B1', 'other', 'anstatt', 'instead of', { tags: ['grammar'], pattern: 'anstatt zu warten' }),
      packWord('A2', 'phrase', 'um zu', 'in order to', { tags: ['grammar'], pattern: 'um Deutsch zu lernen' }),
      packWord('B1', 'phrase', 'nicht nur sondern auch', 'not only but also', { tags: ['grammar'], pattern: 'nicht nur …, sondern auch' }),
    ],
  },
  {
    id: 'exam',
    title: 'Exam starter',
    blurb: 'An original A2 set about offices, stations, and forms. It is not an official Goethe, telc, or TestDaF list.',
    words: [
      packWord('A2', 'noun', 'Ausweis', 'ID card', { article: 'der', plural: 'die Ausweise', tags: ['travel', 'city'] }),
      packWord('A2', 'noun', 'Anmeldung', 'registration', { article: 'die', plural: 'die Anmeldungen', tags: ['city'] }),
      packWord('A2', 'noun', 'Sprechstunde', 'consultation hour', { article: 'die', plural: 'die Sprechstunden', tags: ['work', 'city'] }),
      packWord('A2', 'noun', 'Krankenkasse', 'health insurance fund', { article: 'die', plural: 'die Krankenkassen', tags: ['work'] }),
      packWord('A2', 'noun', 'Formular', 'form', { article: 'das', plural: 'die Formulare', tags: ['work'] }),
      packWord('A2', 'verb', 'unterschreiben', 'to sign', { tags: ['work'], pattern: 'ein Formular unterschreiben' }),
      packWord('A2', 'noun', 'Quittung', 'receipt', { article: 'die', plural: 'die Quittungen', tags: ['shopping'] }),
      packWord('A2', 'noun', 'Fahrplan', 'timetable', { article: 'der', plural: 'die Fahrpläne', tags: ['travel'] }),
      packWord('A2', 'noun', 'Umleitung', 'diversion', { article: 'die', plural: 'die Umleitungen', tags: ['travel'] }),
      packWord('A2', 'noun', 'Bahnsteig', 'platform', { article: 'der', plural: 'die Bahnsteige', tags: ['travel', 'city'] }),
      packWord('A2', 'noun', 'Fahrkartenautomat', 'ticket machine', { article: 'der', plural: 'die Fahrkartenautomaten', tags: ['travel'] }),
      packWord('A2', 'verb', 'entwerten', 'to validate a ticket', { tags: ['travel'], pattern: 'eine Fahrkarte entwerten' }),
      packWord('B1', 'noun', 'Gepäckaufbewahrung', 'left luggage', { article: 'die', tags: ['travel'] }),
      packWord('A2', 'noun', 'Notausgang', 'emergency exit', { article: 'der', plural: 'die Notausgänge', tags: ['travel'] }),
      packWord('B1', 'noun', 'Fundsache', 'lost property', { article: 'die', plural: 'die Fundsachen', tags: ['travel'] }),
      packWord('A2', 'noun', 'Schalter', 'counter', { article: 'der', plural: 'die Schalter', tags: ['travel', 'city'] }),
      packWord('A2', 'noun', 'Durchsage', 'announcement', { article: 'die', plural: 'die Durchsagen', tags: ['travel'] }),
      packWord('A2', 'adjective', 'rechtzeitig', 'in time', { tags: ['travel', 'everyday'] }),
      packWord('A2', 'noun', 'Anschluss', 'connection', { article: 'der', plural: 'die Anschlüsse', tags: ['travel'] }),
      packWord('A2', 'noun', 'Gleis', 'platform / track', { article: 'das', plural: 'die Gleise', tags: ['travel'] }),
      packWord('A2', 'noun', 'Wohnungsschlüssel', 'apartment key', { article: 'der', plural: 'die Wohnungsschlüssel', tags: ['home'] }),
      packWord('A2', 'noun', 'Nebenkosten', 'extra housing costs', { article: 'die', tags: ['home'] }),
      packWord('B1', 'noun', 'Kündigung', 'notice to cancel', { article: 'die', plural: 'die Kündigungen', tags: ['work', 'home'] }),
      packWord('A2', 'noun', 'Öffnungszeit', 'opening hour', { article: 'die', plural: 'die Öffnungszeiten', tags: ['city'] }),
      packWord('A2', 'verb', 'ausfüllen', 'to fill out', { tags: ['work'], pattern: 'ein Formular ausfüllen' }),
    ],
  },
]

export function packById(id: string): WordPack | undefined {
  return PACKS.find((pack) => pack.id === id)
}

export function wordsMissingFromPack(pack: WordPack, existingIds: ReadonlySet<string>): Word[] {
  return pack.words.filter((word) => !existingIds.has(word.id))
}
