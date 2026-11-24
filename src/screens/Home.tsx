import { useEffect, useState } from 'react'
import { requestReminderPermission } from '../lib/device.ts'
import { formatGap } from '../lib/format.ts'
import { clampGoal, hourLabel } from '../lib/settings.ts'
import {
  DIRECTIONS,
  DIRECTION_LABEL,
  LEVEL_FOCUS,
  LEVELS,
  REMINDER_HOURS,
  SESSION_SIZES,
  TOPICS,
  type Direction,
  type Level,
  type PracticePlan,
  type Settings,
  type TopicId,
} from '../lib/types.ts'

export function Home({
  settings,
  plan,
  onPractice,
  onPracticeWords,
  onWords,
  onSettings,
}: {
  settings: Settings
  plan: PracticePlan
  onPractice: () => void
  onPracticeWords: (wordIds: string[]) => void
  onWords: () => void
  onSettings: (settings: Settings) => Promise<void>
}) {
  const [reminderNote, setReminderNote] = useState<string | null>(null)
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const [installHint, setInstallHint] = useState(false)
  useEffect(() => {
    const online = () => setOffline(false)
    const disconnected = () => setOffline(true)
    window.addEventListener('online', online)
    window.addEventListener('offline', disconnected)
    const nav = navigator as Navigator & { standalone?: boolean }
    const installed = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
    setInstallHint(!installed && localStorage.getItem('pocketvoc-install-dismissed') !== '1')
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', disconnected)
    }
  }, [])

  const ready = plan.dueReviews + plan.newAvailable
  const now = Date.now()
  const sessionCount = plan.sessionIds.length
  const goalPct = Math.min(100, Math.round((plan.practicedToday / settings.dailyGoal) * 100))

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

  let note = `${plan.dueReviews} due · ${plan.newAvailable} new`
  if (ready === 0 && plan.newWaiting > 0) note = 'Today’s new cards are done.'
  else if (ready === 0 && plan.nextDue) note = `Next review in ${formatGap(now, plan.nextDue)}`
  else if (ready === 0) {
    note = settings.topics.length > 0 ? 'Nothing is waiting in these topics.' : 'Nothing is waiting in these levels.'
  }

  return (
    <section className="screen home">
      <header className="topbar">
        <div>
          <p className="mark">Pocket</p>
          <p className="mark-sub">Today</p>
        </div>
        <button type="button" className="ghost" onClick={onWords}>
          Words
        </button>
      </header>

      {offline && <p className="hint">Offline. Cards already on this phone still open.</p>}
      {installHint && (
        <div className="hint-row">
          <p className="hint">Add Pocket to the Home Screen. Share this page, then choose Add to Home Screen.</p>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              localStorage.setItem('pocketvoc-install-dismissed', '1')
              setInstallHint(false)
            }}
          >
            Hide
          </button>
        </div>
      )}

      <div className="hero-count">
        <p className="due-count">{ready}</p>
        <p className="due-label">{ready === 1 ? 'card ready' : 'cards ready'}</p>
        <p className="note">{note}</p>
      </div>

      <button type="button" className="primary" disabled={sessionCount === 0} onClick={onPractice}>
        {sessionCount === 0 ? 'Nothing to practice' : sessionCount < ready ? `Practice ${sessionCount}` : 'Practice'}
      </button>

      <div className="goal">
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${goalPct}%` }} />
        </div>
        <p className="quiet">
          {plan.practicedToday} / {settings.dailyGoal} today
        </p>
        <p className="quiet">
          {plan.streak === 0 ? 'No streak yet' : plan.streak === 1 ? '1-day streak' : `${plan.streak}-day streak`}
          {' · '}
          {plan.weekReviews === 0
            ? 'Nothing reviewed this week'
            : `${plan.weekRecalled} of ${plan.weekReviews} recalled`}
        </p>
      </div>

      {(plan.remembered > 0 || plan.struggling.length > 0) && (
        <div className="progress-block">
          {plan.remembered > 0 && (
            <p>{plan.remembered === 1 ? '1 word is sticking.' : `${plan.remembered} words are sticking.`}</p>
          )}
          {plan.struggling.length > 0 && (
            <p className="quiet">Needs work: {plan.struggling.map((item) => item.label).join(', ')}</p>
          )}
          {plan.weakIds.length > 0 && (
            <button type="button" className="ghost" onClick={() => onPracticeWords(plan.weakIds)}>
              {plan.weakIds.length === 1 ? 'Practice this word' : 'Practice these words'}
            </button>
          )}
        </div>
      )}

      {plan.suggestion && (
        <button
          type="button"
          className="ghost"
          onClick={() => {
            const topic = plan.suggestion
            if (topic) void onSettings({ ...settings, topics: [topic] })
          }}
        >
          Show {TOPICS.find((topic) => topic.id === plan.suggestion)?.label} — words slip there most
        </button>
      )}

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
    </section>
  )
}
