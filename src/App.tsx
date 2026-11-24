import { useCallback, useEffect, useState } from 'react'
import { defaultSettings, getSettings, loadPlan, saveSettings, seedIfNeeded } from './lib/db.ts'
import { applySignals, notifyIfHidden, NUDGE_CARD_KEY } from './lib/device.ts'
import type { Level, PracticePlan, Settings } from './lib/types.ts'
import { Capture } from './screens/Capture.tsx'
import { Drills } from './screens/Drills.tsx'
import { Grammar } from './screens/Grammar.tsx'
import { Home } from './screens/Home.tsx'
import { Packs } from './screens/Packs.tsx'
import { Review } from './screens/Review.tsx'
import { Settings as SettingsScreen } from './screens/Settings.tsx'
import { Weak } from './screens/Weak.tsx'
import { Welcome } from './screens/Welcome.tsx'
import { Words } from './screens/Words.tsx'

type View = 'home' | 'review' | 'words' | 'settings' | 'weak' | 'capture' | 'packs' | 'drills' | 'grammar'

async function keepStorage() {
  try {
    await navigator.storage?.persist?.()
  } catch {
    // Private browsing can reject persistent storage.
  }
}

export function App() {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [plan, setPlan] = useState<PracticePlan | null>(null)
  const [view, setView] = useState<View>('home')
  const [focus, setFocus] = useState<string[] | null>(null)
  const [round, setRound] = useState(0)

  const refresh = useCallback(async () => {
    const next = await loadPlan(new Date())
    setSettings(next.settings ?? null)
    setPlan(next.plan)
  }, [])

  useEffect(() => {
    if (!settings || !plan) return
    const current = settings
    const ready = plan.dueReviews + plan.newAvailable
    const label = plan.nextLabel
    const cardId = plan.nextId
    applySignals(current, ready, label, cardId)
    function onVisibility() {
      notifyIfHidden(current, ready, label, cardId)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [settings, plan])

  useEffect(() => {
    if (!ready || !settings) return
    function openNudge() {
      if (document.visibilityState === 'hidden') return
      const id = localStorage.getItem(NUDGE_CARD_KEY)
      if (!id) return
      setFocus([id])
      setView('review')
      window.setTimeout(() => localStorage.removeItem(NUDGE_CARD_KEY), 0)
    }
    openNudge()
    document.addEventListener('visibilitychange', openNudge)
    return () => document.removeEventListener('visibilitychange', openNudge)
  }, [ready, settings])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await seedIfNeeded()
        await keepStorage()
        if (!cancelled) {
          await refresh()
          setReady(true)
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'The trainer could not open its saved data.')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])

  async function start(levels: Level[]) {
    await saveSettings(defaultSettings(levels))
    await refresh()
  }

  function openReview(wordIds: string[] | null) {
    setFocus(wordIds)
    setView('review')
  }

  async function changeSettings(next: Settings) {
    const current = await getSettings()
    await saveSettings({ ...current, ...next, id: 'settings' })
    await refresh()
  }

  return (
    <div className="app">
      {!ready && !error && <p className="status">Opening your deck…</p>}
      {error && (
        <div className="screen">
          <p className="eyebrow">German Pocket Trainer</p>
          <h1 className="title">Saved data is unavailable</h1>
          <p className="lede">{error}</p>
        </div>
      )}
      {ready && !settings && <Welcome onStart={start} />}
      {ready && settings && plan && view === 'home' && (
        <Home
          settings={settings}
          plan={plan}
          onPractice={() => openReview(null)}
          onPracticeWords={(wordIds) => openReview(wordIds)}
          onWords={() => setView('words')}
          onOpenSettings={() => setView('settings')}
          onCapture={() => setView('capture')}
          onPacks={() => setView('packs')}
          onDrills={() => setView('drills')}
          onGrammar={() => setView('grammar')}
          onWeak={() => setView('weak')}
          onSettings={changeSettings}
        />
      )}
      {ready && settings && view === 'packs' && (
        <Packs
          onBack={async () => {
            await refresh()
            setView('home')
          }}
        />
      )}
      {ready && settings && view === 'capture' && (
        <Capture
          settings={settings}
          onBack={async () => {
            await refresh()
            setView('home')
          }}
        />
      )}
      {ready && settings && view === 'drills' && (
        <Drills settings={settings} onBack={() => setView('home')} onSettings={changeSettings} />
      )}
      {ready && settings && view === 'grammar' && <Grammar onBack={() => setView('home')} />}
      {ready && settings && view === 'settings' && (
        <SettingsScreen
          settings={settings}
          collections={plan?.collections ?? []}
          onBack={() => setView('home')}
          onSettings={changeSettings}
        />
      )}
      {ready && settings && plan && view === 'weak' && (
        <Weak
          plan={plan}
          onBack={() => setView('home')}
          onPractice={(wordIds) => openReview(wordIds)}
        />
      )}
      {ready && settings && view === 'review' && (
        <Review
          key={round}
          settings={settings}
          focus={focus}
          onMore={() => {
            setFocus(null)
            setRound((current) => current + 1)
          }}
          onDone={async () => {
            await refresh()
            setFocus(null)
            setView('home')
          }}
        />
      )}
      {ready && settings && view === 'words' && (
        <Words
          onPractice={(wordId) => openReview([wordId])}
          onBack={async () => {
            await refresh()
            setView('home')
          }}
        />
      )}
    </div>
  )
}
