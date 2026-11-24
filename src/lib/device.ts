import { localDayKey } from './settings.ts'
import type { Settings } from './types.ts'

const REMINDED_KEY = 'pocketvoc-reminded-on'
export const NUDGE_CARD_KEY = 'pocketvoc-nudge-card'
let reminderTimer = 0

interface BadgeNavigator {
  setAppBadge?: (count?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

export function stopSpeech(): void {
  window.speechSynthesis?.cancel()
}

export function speakGerman(text: string): boolean {
  const synth = window.speechSynthesis
  if (!synth) return false
  const speak = () => {
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'de-DE'
    utterance.rate = 0.92
    const voice = synth.getVoices().find((item) => item.lang.toLowerCase().startsWith('de'))
    if (voice) utterance.voice = voice
    synth.speak(utterance)
  }
  if (synth.getVoices().length > 0) {
    speak()
    return true
  }
  let started = false
  const run = () => {
    if (started) return
    started = true
    synth.removeEventListener('voiceschanged', run)
    speak()
  }
  synth.addEventListener('voiceschanged', run)
  window.setTimeout(run, 300)
  return true
}

export async function requestReminderPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  const result = await Notification.requestPermission()
  return result === 'granted' ? 'granted' : 'denied'
}

export function reminderBody(ready: number, label?: string | null): string {
  if (label) return `${label} is waiting.`
  return ready === 1 ? '1 German card is waiting.' : `${ready} German cards are waiting.`
}

export function readNudgeCard(storage: Pick<Storage, 'getItem' | 'removeItem'>): string | null {
  const id = storage.getItem(NUDGE_CARD_KEY)
  if (!id) return null
  storage.removeItem(NUDGE_CARD_KEY)
  return id
}

export function applySignals(settings: Settings, ready: number, label?: string | null, cardId?: string | null): void {
  window.clearTimeout(reminderTimer)
  reminderTimer = 0
  void updateBadge(ready)
  if (!canRemind(settings, ready)) return
  const delay = delayUntilHour(settings.reminderHour)
  if (delay === 0) return
  reminderTimer = window.setTimeout(() => {
    if (document.visibilityState === 'visible') return
    notifyReady(ready, label, cardId)
  }, delay)
}

export function notifyIfHidden(settings: Settings, ready: number, label?: string | null, cardId?: string | null): void {
  if (document.visibilityState !== 'hidden') return
  if (!canRemind(settings, ready)) return
  if (delayUntilHour(settings.reminderHour) !== 0) return
  notifyReady(ready, label, cardId)
}

function canRemind(settings: Settings, ready: number): boolean {
  return settings.reminders && ready > 0 && typeof Notification !== 'undefined' && Notification.permission === 'granted'
}

function notifyReady(ready: number, label?: string | null, cardId?: string | null): void {
  const today = localDayKey(new Date())
  if (localStorage.getItem(REMINDED_KEY) === today) return
  try {
    const notification = new Notification('Pocket', {
      body: reminderBody(ready, label),
      tag: 'pocketvoc-due',
      lang: 'en',
    })
    if (cardId) localStorage.setItem(NUDGE_CARD_KEY, cardId)
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
    localStorage.setItem(REMINDED_KEY, today)
  } catch {
    // A private window can refuse notifications even after permission.
  }
}

function delayUntilHour(hour: number): number {
  const target = new Date()
  target.setHours(hour, 0, 0, 0)
  return Math.max(0, target.getTime() - Date.now())
}

async function updateBadge(ready: number): Promise<void> {
  const nav = navigator as Navigator & BadgeNavigator
  try {
    if (ready > 0 && nav.setAppBadge) await nav.setAppBadge(ready)
    else if (nav.clearAppBadge) await nav.clearAppBadge()
  } catch {
    // Badges are a hint on the icon, not part of the review loop.
  }
}
