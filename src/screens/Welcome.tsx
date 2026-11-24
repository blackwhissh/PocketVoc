import { useState } from 'react'
import { LEVEL_FOCUS, LEVELS, type Level } from '../lib/types.ts'

export function Welcome({ onStart }: { onStart: (levels: Level[]) => Promise<void> }) {
  const [selected, setSelected] = useState<Level[]>(['A1'])
  const [busy, setBusy] = useState(false)

  function toggle(level: Level) {
    setSelected((current) => {
      if (current.includes(level)) {
        if (current.length === 1) return current
        return current.filter((item) => item !== level)
      }
      return LEVELS.filter((item) => item === level || current.includes(item))
    })
  }

  return (
    <section className="screen welcome">
      <p className="eyebrow">German Pocket Trainer</p>
      <h1 className="title">Remember words in the gaps of the day.</h1>
      <p className="lede">
        A card appears. You try to recall it, check the answer, and mark how hard that felt. The next review
        moves closer or further away.
      </p>
      <fieldset className="levels">
        <legend>Start with a level</legend>
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            className="level"
            aria-pressed={selected.includes(level)}
            onClick={() => toggle(level)}
          >
            <span>{level}</span>
            <small>{LEVEL_FOCUS[level]}</small>
          </button>
        ))}
      </fieldset>
      <button
        type="button"
        className="primary"
        disabled={busy || selected.length === 0}
        onClick={() => {
          setBusy(true)
          void onStart(selected).finally(() => setBusy(false))
        }}
      >
        Start practicing
      </button>
    </section>
  )
}
