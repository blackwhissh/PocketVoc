import { useState } from 'react'
import { requestReminderPermission } from '../lib/device.ts'
import { LATER_NOTES } from '../lib/later.ts'
import { clampGoal, hourLabel } from '../lib/settings.ts'
import {
  DIRECTIONS,
  DIRECTION_LABEL,
  LEVEL_FOCUS,
  LEVELS,
  REMINDER_HOURS,
  RETENTION_LABEL,
  RETENTIONS,
  SESSION_SIZES,
  TOPICS,
  type Direction,
  type Level,
  type Retention,
  type Settings,
  type TopicId,
} from '../lib/types.ts'

export function Settings({
  settings,
  collections,
  onBack,
  onSettings,
}: {
  settings: Settings
  collections: string[]
  onBack: () => void
  onSettings: (settings: Settings) => Promise<void>
}) {
  const [reminderNote, setReminderNote] = useState<string | null>(null)

  function toggleLevel(level: Level) {
    const has = settings.levels.includes(level)
    if (has && settings.levels.length === 1) return
    const levels = has
      ? settings.levels.filter((item) => item !== level)
      : LEVELS.filter((item) => item === level || settings.levels.includes(item))
    void onSettings({ ...settings, levels })
  }

  function toggleTopic(topic: TopicId) {
    if (settings.topics.length === 0) {
      void onSettings({ ...settings, topics: [topic] })
      return
    }
    const topics = settings.topics.includes(topic)
      ? settings.topics.filter((item) => item !== topic)
      : TOPICS.map((item) => item.id).filter((item) => item === topic || settings.topics.includes(item))
    void onSettings({ ...settings, topics })
  }

  function changeLimit(delta: number) {
    const dailyNewLimit = Math.min(30, Math.max(0, settings.dailyNewLimit + delta))
    if (dailyNewLimit === settings.dailyNewLimit) return
    void onSettings({ ...settings, dailyNewLimit })
  }

  function changeGoal(delta: number) {
    const dailyGoal = clampGoal(settings.dailyGoal + delta)
    if (dailyGoal === settings.dailyGoal) return
    void onSettings({ ...settings, dailyGoal })
  }

  async function toggleReminders() {
    if (settings.reminders) {
      setReminderNote(null)
      await onSettings({ ...settings, reminders: false })
      return
    }
    const permission = await requestReminderPermission()
    if (permission !== 'granted') {
      setReminderNote(
        permission === 'denied'
          ? 'Notifications are blocked for this site.'
          : 'This browser cannot show notifications.',
      )
      return
    }
    setReminderNote(null)
    await onSettings({ ...settings, reminders: true })
  }

  return (
    <section className="screen">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          Back
        </button>
        <p className="mark-sub">Settings</p>
      </header>

      <fieldset className="levels compact">
        <legend>Levels</legend>
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            className="chip"
            aria-pressed={settings.levels.includes(level)}
            title={LEVEL_FOCUS[level]}
            onClick={() => toggleLevel(level)}
          >
            {level}
          </button>
        ))}
      </fieldset>

      <fieldset className="levels topics">
        <legend>Topics</legend>
        <button
          type="button"
          className="chip"
          aria-pressed={settings.topics.length === 0}
          onClick={() => {
            if (settings.topics.length > 0) void onSettings({ ...settings, topics: [] })
          }}
        >
          All
        </button>
        {TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            className="chip"
            aria-pressed={settings.topics.includes(topic.id)}
            onClick={() => toggleTopic(topic.id)}
          >
            {topic.label}
          </button>
        ))}
      </fieldset>

      <fieldset className="levels">
        <legend>Session</legend>
        <div className="choices">
          {SESSION_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              className="chip"
              aria-pressed={settings.sessionSize === size}
              onClick={() => void onSettings({ ...settings, sessionSize: size })}
            >
              {size}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="levels">
        <legend>Direction</legend>
        <div className="choices">
          {DIRECTIONS.map((direction) => (
            <button
              key={direction}
              type="button"
              className="chip"
              aria-pressed={settings.direction === direction}
              onClick={() => void onSettings({ ...settings, direction: direction as Direction })}
            >
              {DIRECTION_LABEL[direction]}
            </button>
          ))}
        </div>
        {settings.direction === 'mixed' && (
          <p className="quiet">Both gives every word its own German card and its own English card.</p>
        )}
      </fieldset>

      <fieldset className="levels">
        <legend>Memory</legend>
        <div className="choices">
          {RETENTIONS.map((retention) => (
            <button
              key={retention}
              type="button"
              className="chip"
              aria-pressed={settings.retention === retention}
              onClick={() => void onSettings({ ...settings, retention: retention as Retention })}
            >
              {RETENTION_LABEL[retention]}
            </button>
          ))}
        </div>
        <p className="quiet">Fewer means longer gaps. More means the card returns sooner.</p>
      </fieldset>

      <fieldset className="levels">
        <legend>Collection</legend>
        <div className="choices">
          <button
            type="button"
            className="chip"
            aria-pressed={settings.collection === ''}
            onClick={() => void onSettings({ ...settings, collection: '' })}
          >
            All
          </button>
          {collections.map((name) => (
            <button
              key={name}
              type="button"
              className="chip"
              aria-pressed={settings.collection === name}
              onClick={() => void onSettings({ ...settings, collection: name })}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="quiet">
          {collections.length === 0
            ? 'Name a collection on a word to practice that group alone.'
            : 'Practice stays inside the collection you pick.'}
        </p>
      </fieldset>

      <div className="stepper">
        <div>
          <p className="step-label">Daily goal</p>
          <p className="quiet">Reviews you want to finish.</p>
        </div>
        <div className="step-controls">
          <button type="button" className="step" onClick={() => changeGoal(-5)} aria-label="Lower daily goal">
            −
          </button>
          <span>{settings.dailyGoal}</span>
          <button type="button" className="step" onClick={() => changeGoal(5)} aria-label="Raise daily goal">
            +
          </button>
        </div>
      </div>

      <div className="stepper">
        <div>
          <p className="step-label">New cards each day</p>
          <p className="quiet">Due reviews always come first.</p>
        </div>
        <div className="step-controls">
          <button type="button" className="step" onClick={() => changeLimit(-5)} aria-label="Fewer new cards">
            −
          </button>
          <span>{settings.dailyNewLimit}</span>
          <button type="button" className="step" onClick={() => changeLimit(5)} aria-label="More new cards">
            +
          </button>
        </div>
      </div>

      <div className="stepper">
        <div>
          <p className="step-label">Reminder</p>
          <p className="quiet">One nudge after this hour, when you leave with cards waiting.</p>
        </div>
        <button
          type="button"
          className="chip remind"
          aria-pressed={settings.reminders}
          onClick={() => void toggleReminders()}
        >
          {settings.reminders ? 'On' : 'Off'}
        </button>
      </div>
      {settings.reminders && (
        <label className="hour">
          After
          <select
            value={settings.reminderHour}
            onChange={(event) => void onSettings({ ...settings, reminderHour: Number(event.target.value) })}
          >
            {REMINDER_HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {hourLabel(hour)}
              </option>
            ))}
          </select>
        </label>
      )}
      {reminderNote && <p className="error">{reminderNote}</p>}

      <label className="toggle-line">
        <input
          type="checkbox"
          checked={settings.speech}
          onChange={(event) => void onSettings({ ...settings, speech: event.target.checked })}
        />
        Pronunciation on the answer
      </label>

      <h2>Not on this phone yet</h2>
      {LATER_NOTES.map((note) => (
        <p key={note} className="quiet">
          {note}
        </p>
      ))}
    </section>
  )
}
