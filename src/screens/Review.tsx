import { useEffect, useRef, useState } from 'react'
import { answersMatch, checkCorrection, checkExpected, promptForCheck, wordChecks } from '../lib/checks.ts'
import { reviewSide } from '../lib/cards.ts'
import { applyReview, loadCapture, loadClip, loadPlan, loadWord, revertReview } from '../lib/db.ts'
import { speakGerman, stopSpeech } from '../lib/device.ts'
import { formatGap, headword, typeLabel } from '../lib/format.ts'
import { germanToSpeak, promptText, type PromptSide } from '../lib/practice.ts'
import { previewRatings, ratingLabel, RATING_ORDER, shouldRequeue, toCardInput } from '../lib/scheduler.ts'
import { compoundFor, ipaFor } from '../lib/shape.ts'
import { queueAfterUndo } from '../lib/undo.ts'
import type { Settings, StoredCard, Word, WordClip } from '../lib/types.ts'
import type { Grade, RecordLog } from 'ts-fsrs'
import { Rating } from 'ts-fsrs'

interface ShownCard {
  word: Word
  card: StoredCard
  side: PromptSide
  reviewedAt: number
  preview: RecordLog
}

interface UndoPoint {
  wordId: string
  card: StoredCard
  logId: string
  indexBefore: number
  requeuedAt: number | null
  again: boolean
}

export function Review({
  settings,
  focus,
  onDone,
  onMore,
}: {
  settings: Settings
  focus: readonly string[] | null
  onDone: () => Promise<void>
  onMore: () => void
}) {
  const [queue, setQueue] = useState<string[] | null>(null)
  const [index, setIndex] = useState(0)
  const [shown, setShown] = useState<ShownCard | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [speechNote, setSpeechNote] = useState<string | null>(null)
  const [reviewed, setReviewed] = useState(0)
  const [again, setAgain] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const [requeues] = useState(() => new Map<string, number>())
  const [undo, setUndo] = useState<UndoPoint | null>(null)
  const [checkIndex, setCheckIndex] = useState(0)
  const [missedCheck, setMissedCheck] = useState(false)
  const [notes, setNotes] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [missed, setMissed] = useState<string[]>([])
  const saving = useRef(false)
  const checkLock = useRef(false)

  useEffect(() => {
    if (focus) {
      setQueue([...focus])
      return
    }
    let cancelled = false
    void loadPlan(new Date()).then((result) => {
      if (!cancelled) setQueue(result.plan?.sessionIds ?? [])
    })
    return () => {
      cancelled = true
    }
  }, [focus])

  const wordId = queue?.[index]

  useEffect(() => {
    if (!wordId) return
    let cancelled = false
    setShown(null)
    setRevealed(false)
    setSpeechNote(null)
    setCheckIndex(0)
    setMissedCheck(false)
    setNotes([])
    setDraft('')
    checkLock.current = false
    stopSpeech()
    void loadWord(wordId).then((loaded) => {
      if (cancelled) return
      if (!loaded) {
        setIndex((current) => current + 1)
        return
      }
      const reviewedAt = new Date()
      setShown({
        word: loaded.word,
        card: loaded.card,
        side: reviewSide(loaded.card, settings.direction),
        reviewedAt: reviewedAt.getTime(),
        preview: previewRatings(toCardInput(loaded.card), reviewedAt, true, settings.retention),
      })
    })
    return () => {
      cancelled = true
      stopSpeech()
    }
  }, [wordId, settings.direction])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
        return
      if (!shown || busy) return
      if (event.key === 'z' && undo) {
        event.preventDefault()
        void undoLast()
        return
      }
      const pending = wordChecks(shown.word)[checkIndex]
      if (!revealed && pending?.kind === 'article') {
        const picked = { '1': 'der', '2': 'die', '3': 'das' }[event.key]
        if (picked) {
          event.preventDefault()
          answerCheck(picked)
        }
        return
      }
      if (!revealed && !pending && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault()
        setRevealed(true)
        return
      }
      const ratingByKey: Record<string, Grade | undefined> = {
        '1': Rating.Again,
        '2': Rating.Hard,
        '3': Rating.Good,
        '4': Rating.Easy,
      }
      const rating = ratingByKey[event.key]
      if (revealed && rating && !(missedCheck && rating !== Rating.Again)) {
        event.preventDefault()
        void rate(rating)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    checkLock.current = false
  }, [checkIndex, wordId])

  function answerCheck(given: string) {
    if (!shown || checkLock.current) return
    const checks = wordChecks(shown.word)
    const current = checks[checkIndex]
    if (!current) return
    checkLock.current = true
    const expected = checkExpected(shown.word, current.kind)
    if (!answersMatch(current.kind, expected, given)) {
      setMissedCheck(true)
      setNotes((currentNotes) => [...currentNotes, checkCorrection(current.kind, expected)])
    }
    setDraft('')
    if (checkIndex + 1 >= checks.length) setRevealed(true)
    setCheckIndex((currentIndex) => currentIndex + 1)
  }

  async function rate(rating: Grade) {
    if (!shown || !wordId || saving.current) return
    if (missedCheck && rating !== Rating.Again) return
    saving.current = true
    setBusy(true)
    setError(null)
    stopSpeech()
    try {
      const scheduled = shown.preview[rating].card
      const logId = await applyReview(wordId, rating, new Date(shown.reviewedAt), scheduled)
      const times = requeues.get(wordId) ?? 0
      const bringBack = shouldRequeue(rating, scheduled.due.getTime(), shown.reviewedAt, times)
      const requeuedAt = bringBack ? Math.min(queue?.length ?? 0, index + 3) : null
      if (bringBack) requeues.set(wordId, times + 1)
      setUndo({
        wordId,
        card: shown.card,
        logId,
        indexBefore: index,
        requeuedAt,
        again: rating === Rating.Again,
      })
      setReviewed((count) => count + 1)
      if (rating === Rating.Again) {
        setAgain((count) => count + 1)
        setMissed((list) => [...list, headword(shown.word)])
      }
      setRevealed(false)
      setShown(null)
      setQueue((current) => {
        const next = current ? current.slice() : []
        if (requeuedAt !== null) next.splice(requeuedAt, 0, wordId)
        return next
      })
      setIndex((current) => current + 1)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The rating could not be saved.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function undoLast() {
    if (!undo || saving.current) return
    saving.current = true
    setBusy(true)
    setError(null)
    stopSpeech()
    try {
      await revertReview(undo.wordId, undo.card, undo.logId)
      if (undo.requeuedAt !== null) {
        const times = requeues.get(undo.wordId) ?? 0
        if (times <= 1) requeues.delete(undo.wordId)
        else requeues.set(undo.wordId, times - 1)
      }
      setQueue((current) => queueAfterUndo(current ?? [], undo))
      setIndex(undo.indexBefore)
      setReviewed((count) => Math.max(0, count - 1))
      if (undo.again) {
        setAgain((count) => Math.max(0, count - 1))
        setMissed((list) => list.slice(0, -1))
      }
      setUndo(null)
      setRevealed(false)
      setShown(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The last rating could not be undone.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!queue || index < queue.length) return
    let cancelled = false
    void loadPlan(new Date()).then((result) => {
      if (!cancelled) setRemaining(result.plan?.readyIds.length ?? 0)
    })
    return () => {
      cancelled = true
    }
  }, [queue, index])

  if (!queue) return <p className="status">Gathering cards…</p>

  if (index >= queue.length) {
    return (
      <section className="screen summary">
        <p className="eyebrow">Session</p>
        <h1 className="title">{reviewed === 0 ? 'Nothing was due' : 'Session complete'}</h1>
        <dl className="summary-list">
          <div>
            <dt>Reviews</dt>
            <dd>{reviewed}</dd>
          </div>
          <div>
            <dt>Marked Again</dt>
            <dd>{again}</dd>
          </div>
          <div>
            <dt>Still ready</dt>
            <dd>{remaining}</dd>
          </div>
        </dl>
        {missed.length > 0 && <p className="quiet">Missed {missed.join(', ')}</p>}
        {undo && (
          <button type="button" className="ghost" disabled={busy} onClick={() => void undoLast()}>
            Undo last rating
          </button>
        )}
        {remaining > 0 && (
          <button type="button" className="primary" onClick={onMore}>
            Practice more
          </button>
        )}
        <button type="button" className={remaining > 0 ? 'ghost' : 'primary'} onClick={() => void onDone()}>
          {remaining > 0 ? 'Back home' : 'Done'}
        </button>
      </section>
    )
  }

  const progress = Math.round((index / queue.length) * 100)
  const checks = shown ? wordChecks(shown.word) : []
  const currentCheck = checks[checkIndex]
  const prompt = shown ? promptForCheck(shown.word, shown.side, revealed ? undefined : currentCheck?.kind) : ''
  const grades: Grade[] = missedCheck ? [Rating.Again] : [...RATING_ORDER]

  return (
    <section className="screen review">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={() => void onDone()}>
          Close
        </button>
        {undo && (
          <button type="button" className="text-btn" disabled={busy} onClick={() => void undoLast()}>
            Undo
          </button>
        )}
        <p className="count">
          {index + 1} / {queue.length}
        </p>
      </header>
      <div className="progress" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>

      {shown ? (
        <article className={`slip${prompt.length > 22 ? ' long' : ''}`}>
          <p className="meta">
            {shown.word.level} · {typeLabel(shown.word.wordType)}
          </p>
          {shown.word.captureId && <CapturePhoto id={shown.word.captureId} />}
          {shown.side === 'en' && <p className="cue">Recall the German</p>}
          {revealed || currentCheck ? (
            <h1 className="word">{prompt}</h1>
          ) : (
            <button type="button" className="reveal" onClick={() => setRevealed(true)}>
              <h1 className="word">{prompt}</h1>
              <span>{shown.side === 'en' ? 'Tap for the German' : 'Tap to reveal'}</span>
            </button>
          )}
          {!revealed && currentCheck?.kind === 'article' && (
            <div className="check">
              <p>{currentCheck.label}</p>
              <div className="check-choices">
                {(['der', 'die', 'das'] as const).map((article) => (
                  <button key={article} type="button" onClick={() => answerCheck(article)}>
                    {article}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!revealed && currentCheck && currentCheck.kind !== 'article' && (
            <form
              className="check"
              onSubmit={(event) => {
                event.preventDefault()
                answerCheck(draft)
              }}
            >
              <label>
                {currentCheck.label}
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  autoComplete="off"
                  enterKeyHint="done"
                />
              </label>
              <button type="submit">Check</button>
            </form>
          )}
          {!revealed &&
            notes.map((note) => (
              <p key={note} className="check-note">
                {note}
              </p>
            ))}
          {revealed && missedCheck && (
            <p className="check-note">That detail was off, so this card comes back soon.</p>
          )}
          {revealed && (
            <Answer
              word={shown.word}
              side={shown.side}
              speech={settings.speech}
              speechNote={speechNote}
              onSpeak={() => {
                const spoken = speakGerman(germanToSpeak(shown.word))
                setSpeechNote(spoken ? null : 'This browser cannot speak German.')
              }}
            />
          )}
        </article>
      ) : (
        <article className="slip">
          <p className="status ink">Loading card…</p>
        </article>
      )}

      {error && <p className="error">{error}</p>}

      <div className={`ratings${grades.length === 1 ? ' single' : ''}`} aria-label="How hard was the recall?">
        {grades.map((rating) => {
          const name = ratingLabel(rating).toLowerCase()
          const gap = shown ? formatGap(shown.reviewedAt, shown.preview[rating].card.due.getTime()) : '…'
          return (
            <button
              key={rating}
              type="button"
              className={`rate ${name}`}
              disabled={!revealed || busy || !shown}
              onClick={() => void rate(rating)}
            >
              {ratingLabel(rating)}
              <span>{gap}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function CapturePhoto({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let current: string | null = null
    let cancelled = false
    void loadCapture(id).then((record) => {
      if (cancelled || !record?.image) return
      current = URL.createObjectURL(record.image)
      setUrl(current)
    })
    return () => {
      cancelled = true
      if (current) URL.revokeObjectURL(current)
    }
  }, [id])
  if (!url) return null
  return <img className="capture-photo" src={url} alt="" />
}

function ClipBits({ wordId }: { wordId: string }) {
  const [clip, setClip] = useState<WordClip | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    let current: string | null = null
    void loadClip(wordId).then((found) => {
      if (!live) return
      setClip(found ?? null)
      if (found?.image) {
        current = URL.createObjectURL(found.image)
        setImageUrl(current)
      }
    })
    return () => {
      live = false
      if (current) URL.revokeObjectURL(current)
    }
  }, [wordId])
  if (!clip?.image && !clip?.audio) return null
  return (
    <div>
      {imageUrl && <img className="capture-photo" src={imageUrl} alt="" />}
      {clip.audio && (
        <button
          type="button"
          className="speak"
          onClick={() => {
            const url = URL.createObjectURL(clip.audio as Blob)
            const audio = new Audio(url)
            audio.onended = () => URL.revokeObjectURL(url)
            void audio.play()
          }}
        >
          Play your recording
        </button>
      )}
    </div>
  )
}

function Answer({
  word,
  side,
  speech,
  speechNote,
  onSpeak,
}: {
  word: Word
  side: PromptSide
  speech: boolean
  speechNote: string | null
  onSpeak: () => void
}) {
  return (
    <div className="answer">
      {side === 'en' ? (
        <p className="meaning german-answer">{promptText(word, 'de')}</p>
      ) : (
        <p className="meaning">{word.translations.join(' / ')}</p>
      )}
      {word.plural && (
        <p className="detail">
          <span>Plural</span> {word.plural}
        </p>
      )}
      {word.pattern && (
        <p className="detail">
          <span>Pattern</span> {word.pattern}
        </p>
      )}
      {ipaFor(word) && (
        <p className="detail">
          <span>Pronunciation</span> {ipaFor(word)}
        </p>
      )}
      {compoundFor(word) && (
        <p className="detail">
          <span>Parts</span> {compoundFor(word)}
        </p>
      )}
      {word.example && (
        <figure>
          <blockquote>{word.example.sentence}</blockquote>
          {word.example.translation && <figcaption>{word.example.translation}</figcaption>}
        </figure>
      )}
      {word.example2 && (
        <figure>
          <blockquote>{word.example2.sentence}</blockquote>
          {word.example2.translation && <figcaption>{word.example2.translation}</figcaption>}
        </figure>
      )}
      <ClipBits wordId={word.id} />
      {speech && (
        <button type="button" className="speak" onClick={onSpeak}>
          Hear it
        </button>
      )}
      {speechNote && <p className="detail">{speechNote}</p>}
    </div>
  )
}
