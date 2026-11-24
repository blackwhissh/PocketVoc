import { useEffect, useState } from 'react'
import { answersMatch } from '../lib/checks.ts'
import { listWords } from '../lib/db.ts'
import { articleWords, levelReadout, levelSample, patternWords } from '../lib/drills.ts'
import { headword } from '../lib/format.ts'
import type { Settings, Word } from '../lib/types.ts'

type Mode = 'menu' | 'article' | 'pattern' | 'level'

export function Drills({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const [mode, setMode] = useState<Mode>('menu')
  const [words, setWords] = useState<Word[]>([])

  useEffect(() => {
    void listWords().then((all) => setWords(all.filter((word) => settings.levels.includes(word.level))))
  }, [settings.levels])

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
      {mode === 'level' && <LevelRound words={levelSample(words)} />}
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

function LevelRound({ words }: { words: Word[] }) {
  const [index, setIndex] = useState(0)
  const [known, setKnown] = useState(0)
  const word = words[index]
  if (words.length === 0) return <p className="quiet">No words are in the selected levels.</p>
  if (!word) return <p className="note">{levelReadout(known, words.length)}</p>
  return (
    <>
      <h1 className="title">{headword(word)}</h1>
      <div className="row-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            setKnown((value) => value + 1)
            setIndex((value) => value + 1)
          }}
        >
          I know it
        </button>
        <button type="button" className="ghost" onClick={() => setIndex((value) => value + 1)}>
          Not yet
        </button>
      </div>
    </>
  )
}
