export interface TableRow {
  german: string
  translation: string
  level?: string
  article?: string
  plural?: string
  pattern?: string
}

export function parseTable(text: string): TableRow[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
  if (lines.length === 0) return []
  const delimiter = lines.some((line) => line.includes('\t')) ? '\t' : ','
  const rows = lines.map((line) => splitLine(line, delimiter))
  const header = rows[0]?.map((cell) => cell.trim().toLowerCase()) ?? []
  const named = header.includes('german') || header.includes('front') || header.includes('translation')
  const body = named ? rows.slice(1) : rows
  const index = (names: string[], fallback: number) => {
    const found = names.map((name) => header.indexOf(name)).find((value) => value >= 0)
    return found ?? fallback
  }
  const germanAt = named ? index(['german', 'front', 'wort'], 0) : 0
  const englishAt = named ? index(['translation', 'english', 'back', 'meaning'], 1) : 1
  const levelAt = named ? index(['level', 'cefr'], -1) : -1
  const articleAt = named ? index(['article'], -1) : -1
  const pluralAt = named ? index(['plural'], -1) : -1
  const patternAt = named ? index(['pattern'], -1) : -1
  return body.flatMap((cells) => {
    const german = cells[germanAt]?.trim() ?? ''
    const translation = cells[englishAt]?.trim() ?? ''
    if (!german || !translation) return []
    return [
      {
        german,
        translation,
        ...(levelAt >= 0 && cells[levelAt]?.trim() ? { level: cells[levelAt].trim() } : {}),
        ...(articleAt >= 0 && cells[articleAt]?.trim() ? { article: cells[articleAt].trim() } : {}),
        ...(pluralAt >= 0 && cells[pluralAt]?.trim() ? { plural: cells[pluralAt].trim() } : {}),
        ...(patternAt >= 0 && cells[patternAt]?.trim() ? { pattern: cells[patternAt].trim() } : {}),
      },
    ]
  })
}

function splitLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t') return line.split('\t')
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (const char of line) {
    if (char === '"') {
      quoted = !quoted
      continue
    }
    if (char === delimiter && !quoted) {
      cells.push(current)
      current = ''
      continue
    }
    current += char
  }
  cells.push(current)
  return cells
}

export async function lookupTranslation(query: string, intoGerman: boolean): Promise<string> {
  const pair = intoGerman ? 'en|de' : 'de|en'
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(query)}&langpair=${pair}`
  const response = await fetch(url)
  if (!response.ok) throw new Error('The lookup did not answer.')
  const body = (await response.json()) as { responseData?: { translatedText?: string } }
  const text = body.responseData?.translatedText?.trim() ?? ''
  if (!text || text.toUpperCase().includes('INVALID')) throw new Error('No translation came back.')
  return text
}

export function listenOnce(lang: string): Promise<string> {
  const Speech = (window as Window & { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor })
    .SpeechRecognition ?? (window as Window & { webkitSpeechRecognition?: SpeechCtor }).webkitSpeechRecognition
  if (!Speech) return Promise.reject(new Error('This browser cannot hear speech.'))
  return new Promise((resolve, reject) => {
    const recognition = new Speech()
    recognition.lang = lang
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const heard = event.results[0]?.[0]?.transcript?.trim() ?? ''
      if (heard) resolve(heard)
      else reject(new Error('Nothing was heard.'))
    }
    recognition.onerror = () => reject(new Error('The microphone did not hear a word.'))
    recognition.start()
  })
}

interface SpeechCtor {
  new (): {
    lang: string
    interimResults: boolean
    maxAlternatives: number
    onresult: ((event: { results: { [index: number]: { [index: number]: { transcript?: string } } } }) => void) | null
    onerror: (() => void) | null
    start: () => void
  }
}
