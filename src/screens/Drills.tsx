import { useEffect, useState } from 'react'
import { answersMatch } from '../lib/checks.ts'
import { listWords } from '../lib/db.ts'
import { articleWords, levelReadout, levelSample, patternWords, suggestedLevels } from '../lib/drills.ts'
import { headword } from '../lib/format.ts'
import type { Level, Settings, Word } from '../lib/types.ts'

type Mode = 'menu' | 'article' | 'pattern' | 'level'

export function Drills({
  settings,
  onBack,
  onSettings,
}: {
  settings: Settings
  onBack: () => void
  onSettings: (settings: Settings) => Promise<void>
}) {
  const [mode, setMode] = useState<Mode>('menu')
  const [deck, setDeck] = useState<Word[]>([])

  useEffect(() => {
    void listWords().then(setDeck)
  }, [])

  const words = deck.filter((word) => settings.levels.includes(word.level))

  return (
    <section className="screen">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={mode === 'menu' ? onBack : () => setMode('menu')}>
          Back
        </button>
        <p className="mark-sub">Drills</p>
      </header>
      {mode === 'menu' && (
        <>
          <h1 className="title small">A short round</h1>
          <p className="quiet">These rounds stay off your review schedule.</p>
          <button type="button" className="primary" onClick={() => setMode('article')}>
            Articles
          </button>
          <button type="button" className="ghost" onClick={() => setMode('pattern')}>
            Patterns
          </button>
          <button type="button" className="ghost" onClick={() => setMode('level')}>
            Level check
          </button>
        </>
      )}
      {mode === 'article' && <ArticleRound words={articleWords(words)} />}
      {mode === 'pattern' && <PatternRound words={patternWords(words)} />}
      {mode === 'level' && (
        <LevelRound
          words={levelSample(deck)}
          current={settings.levels}
          onApply={(levels) => void onSettings({ ...settings, levels })}
        />
      )}
    </section>
  )
}

function ArticleRound({ words }: { words: Word[] }) {
  const [index, setIndex] = useState(0)
  const [hits, setHits] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const word = words[index]
  if (words.length === 0) return <p className="quiet">No nouns with an article are in the selected levels.</p>
  if (index >= words.length) return <p className="note">{hits} of {words.length} articles.</p>
  if (note) {
    return (
      <>
        <p className="note">{note}</p>
        <p className="quiet">
          {hits} of {index + 1} so far.
        </p>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setNote(null)
            setIndex((value) => value + 1)
          }}
        >
          Next
        </button>
      </>
    )
  }
  return (
    <>
      <h1 className="title">{word.german}</h1>
      <div className="choices">
        {(['der', 'die', 'das'] as const).map((article) => (
          <button
            key={article}
            type="button"
            className="chip"
            onClick={() => {
              const hit = article === word.article
              if (hit) setHits((value) => value + 1)
              setNote(hit ? `${article} ${word.german}` : `${word.article} ${word.german}`)
            }}
          >
            {article}
          </button>
        ))}
      </div>
    </>
  )
}

function PatternRound({ words }: { words: Word[] }) {
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const word = words[index]
  if (words.length === 0) return <p className="quiet">No patterns are in the selected levels.</p>
  if (index >= words.length) return <p className="note">Pattern round finished.</p>
  return (
    <>
      <h1 className="title small">{headword(word)}</h1>
      <p className="quiet">{word.translations.join(' / ')}</p>
      <label>
        Pattern
        <input value={typed} onChange={(event) => setTyped(event.target.value)} autoCapitalize="off" />
      </label>
      <button
        type="button"
        className="primary"
        onClick={() => {
          const expected = word.pattern ?? ''
          setNote(answersMatch('pattern', expected, typed) ? expected : `It was: ${expected}`)
        }}
      >
        Check
      </button>
      {note && <p className="note">{note}</p>}
      {note && (
        <button
          type="button"
          className="ghost"
          onClick={() => {
            setTyped('')
            setNote(null)
            setIndex((value) => value + 1)
          }}
        >
          Next
        </button>
      )}
    </>
  )
}

function LevelRound({
  words,
  current,
  onApply,
}: {
  words: Word[]
  current: Level[]
  onApply: (levels: Level[]) => void
}) {
  const [index, setIndex] = useState(0)
  const [known, setKnown] = useState(0)
  const [results, setResults] = useState<{ level: Level; known: boolean }[]>([])
  const word = words[index]
  if (words.length === 0) return <p className="quiet">No words are on this phone yet.</p>
  if (!word) {
    const suggestion = suggestedLevels(results)
    const same = suggestion.join() === current.join()
    return (
      <>
        <p className="note">{levelReadout(known, words.length)}</p>
        <p className="quiet">
          {same
            ? `Your levels already match this check: ${suggestion.join(', ')}.`
            : `A rough place to start is ${suggestion.join(', ')}.`}
        </p>
        {!same && (
          <button type="button" className="primary" onClick={() => onApply(suggestion)}>
            Study {suggestion.join(' · ')}
          </button>
        )}
      </>
    )
  }
  function mark(knows: boolean) {
    setResults((list) => [...list, { level: word.level, known: knows }])
    if (knows) setKnown((value) => value + 1)
    setIndex((value) => value + 1)
  }
  return (
    <>
      <h1 className="title">{headword(word)}</h1>
      <div className="row-actions">
        <button type="button" className="primary" onClick={() => mark(true)}>
          I know it
        </button>
        <button type="button" className="ghost" onClick={() => mark(false)}>
          Not yet
        </button>
      </div>
    </>
  )
}
