import { useEffect, useState } from 'react'
import { formatGap } from '../lib/format.ts'
import { TOPICS, type PracticePlan, type Settings } from '../lib/types.ts'

export function Home({
  settings,
  plan,
  onPractice,
  onPracticeWords,
  onWords,
  onOpenSettings,
  onCapture,
  onPacks,
  onDrills,
  onGrammar,
  onWeak,
  onSettings,
}: {
  settings: Settings
  plan: PracticePlan
  onPractice: () => void
  onPracticeWords: (wordIds: string[]) => void
  onWords: () => void
  onOpenSettings: () => void
  onCapture: () => void
  onPacks: () => void
  onDrills: () => void
  onGrammar: () => void
  onWeak: () => void
  onSettings: (settings: Settings) => Promise<void>
}) {
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const [installHint, setInstallHint] = useState(false)
  const [installCopy, setInstallCopy] = useState('')
  useEffect(() => {
    const online = () => setOffline(false)
    const disconnected = () => setOffline(true)
    window.addEventListener('online', online)
    window.addEventListener('offline', disconnected)
    const nav = navigator as Navigator & { standalone?: boolean }
    const installed = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
    setInstallHint(!installed && localStorage.getItem('pocketvoc-install-dismissed') !== '1')
    setInstallCopy(
      /android/i.test(navigator.userAgent)
        ? 'Add Pocket to the Home Screen. Open the browser menu, then choose Add to Home screen or Install app.'
        : 'Add Pocket to the Home Screen. Share this page, then choose Add to Home Screen.',
    )
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', disconnected)
    }
  }, [])

  const ready = plan.dueReviews + plan.newAvailable
  const now = Date.now()
  const sessionCount = plan.sessionIds.length
  const goalPct = Math.min(100, Math.round((plan.practicedToday / settings.dailyGoal) * 100))
  const busiest = Math.max(1, ...plan.days.map((day) => day.reviews))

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
        <button type="button" className="ghost" onClick={onOpenSettings}>
          Settings
        </button>
        <button type="button" className="ghost" onClick={onWords}>
          Words
        </button>
      </header>

      {offline && <p className="hint">Offline. Cards already on this phone still open.</p>}
      {installHint && (
        <div className="hint-row">
          <p className="hint">{installCopy}</p>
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
      <button type="button" className="ghost" onClick={onCapture}>
        Add a sentence
      </button>
      <button type="button" className="ghost" onClick={onPacks}>
        Add a pack
      </button>
      <button type="button" className="ghost" onClick={onDrills}>
        Drills
      </button>
      <button type="button" className="ghost" onClick={onGrammar}>
        Grammar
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
        <div className="week" aria-label="Reviews on each of the last seven days">
          {plan.days.map((day, index) => (
            <div key={`${day.label}-${index}`}>
              <span>
                <i style={{ height: `${Math.round((day.reviews / busiest) * 100)}%` }} />
              </span>
              <small>
                {day.label}
                <b>{day.reviews}</b>
              </small>
            </div>
          ))}
        </div>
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
          {plan.weak.length > plan.struggling.length && (
            <button type="button" className="ghost" onClick={onWeak}>
              See all {plan.weak.length}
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
      <p className="quiet">Levels, topics, session length, and reminders are in Settings.</p>
    </section>
  )
}
