import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { addWord, deleteWord, exportBackup, importBackup, listWords, resetCard, resetScheduling, saveClip, updateWord } from '../lib/db.ts'
import { germanKey, headword } from '../lib/format.ts'
import { listenOnce, lookupTranslation, parseTable } from '../lib/table.ts'
import { LEVELS, TOPICS, WORD_TYPES, type Article, type Level, type TopicId, type Word, type WordType } from '../lib/types.ts'

const emptyForm = {
  german: '',
  translation: '',
  level: 'A1' as Level,
  wordType: 'noun' as WordType,
  article: 'die' as Article,
  plural: '',
  pattern: '',
  sentence: '',
  sentenceEn: '',
  sentence2: '',
  sentence2En: '',
  ipa: '',
  compound: '',
  topics: ['mine'] as TopicId[],
  collection: '',
}

export function Words({
  onBack,
  onPractice,
}: {
  onBack: () => Promise<void>
  onPractice: (wordId: string) => void
}) {
  const [words, setWords] = useState<Word[]>([])
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [message, setMessage] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ id: string; label: string } | null>(null)
  const [editing, setEditing] = useState<Word | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [clipNote, setClipNote] = useState<string | null>(null)
  const [pendingImage, setPendingImage] = useState<Blob | null>(null)
  const [pendingAudio, setPendingAudio] = useState<Blob | null>(null)
  const [recording, setRecording] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  async function reload() {
    setWords(await listWords())
  }

  useEffect(() => {
    void reload()
  }, [])

  const similar = useMemo(() => {
    const key = germanKey(form.german)
    if (!key) return null
    const found = words.find((word) => word.id !== editing?.id && germanKey(word.german) === key)
    return found ? headword(found) : null
  }, [editing?.id, form.german, words])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return words
    return words.filter((word) => {
      const haystack = [word.german, word.article ?? '', word.collection ?? '', ...word.translations, ...word.tags].join(' ').toLowerCase()
      return haystack.includes(needle)
    })
  }, [query, words])

  function beginEdit(word: Word) {
    setEditing(word)
    setSaved(null)
    setError(null)
    setMessage(null)
    setForm({
      german: word.german,
      translation: word.translations.join(' / '),
      level: word.level,
      wordType: word.wordType,
      article: word.article ?? 'die',
      plural: word.plural ?? '',
      pattern: word.pattern ?? '',
      sentence: word.example?.sentence ?? '',
      sentenceEn: word.example?.translation ?? '',
      sentence2: word.example2?.sentence ?? '',
      sentence2En: word.example2?.translation ?? '',
      ipa: word.ipa ?? '',
      compound: word.compound ?? '',
      topics: TOPICS.filter((topic) => topic.tags.some((tag) => word.tags.includes(tag))).map((topic) => topic.id),
      collection: word.collection ?? '',
    })
    formRef.current?.scrollIntoView({ block: 'start' })
  }

  function cancelEdit() {
    setEditing(null)
    setForm(emptyForm)
    setError(null)
  }

  async function onAdd(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setSaved(null)
    const german = form.german.trim()
    const translation = form.translation.trim()
    if (!german || !translation) {
      setError('Add the German word and an English meaning.')
      return
    }
    const unchanged = editing && translation === editing.translations.join(' / ')
    const tags = [
      ...new Set(form.topics.flatMap((id) => TOPICS.find((topic) => topic.id === id)?.tags ?? [])),
    ]
    const word: Word = {
      id: editing?.id ?? `user-${crypto.randomUUID()}`,
      german,
      translations: unchanged ? editing.translations : [translation],
      level: form.level,
      wordType: form.wordType,
      tags: tags.length > 0 ? tags : ['personal'],
      ...(form.wordType === 'noun' ? { article: form.article } : {}),
      ...(form.wordType === 'noun' && form.plural.trim() ? { plural: form.plural.trim() } : {}),
      ...(form.pattern.trim() ? { pattern: form.pattern.trim() } : {}),
      ...(form.sentence.trim()
        ? { example: { sentence: form.sentence.trim(), translation: form.sentenceEn.trim() } }
        : {}),
      ...(form.sentence2.trim()
        ? { example2: { sentence: form.sentence2.trim(), translation: form.sentence2En.trim() } }
        : {}),
      ...(form.ipa.trim() ? { ipa: form.ipa.trim() } : {}),
      ...(form.compound.trim() ? { compound: form.compound.trim() } : {}),
      ...(form.collection.trim() ? { collection: form.collection.trim() } : {}),
    }
    try {
      if (editing) {
        await updateWord(word)
        setMessage(`Updated ${headword(word)}.`)
      } else {
        await addWord(word)
        setSaved({ id: word.id, label: headword(word) })
      }
      if (pendingImage || pendingAudio) {
        await saveClip(word.id, {
          ...(pendingImage ? { image: pendingImage } : {}),
          ...(pendingAudio ? { audio: pendingAudio } : {}),
        })
      }
      setPendingImage(null)
      setPendingAudio(null)
      setEditing(null)
      setForm(emptyForm)
      await reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The word could not be saved.')
    }
  }

  async function onImport(file: File) {
    setError(null)
    setMessage(null)
    try {
      const text = await file.text()
      let data: unknown
      try {
        data = JSON.parse(text)
      } catch {
        data = parseTable(text).map((row) => ({
          german: row.german,
          translation: row.translation,
          level: row.level && ['A1', 'A2', 'B1', 'B2'].includes(row.level) ? row.level : 'A1',
          ...(row.article ? { article: row.article, wordType: 'noun' } : {}),
          ...(row.plural ? { plural: row.plural } : {}),
          ...(row.pattern ? { pattern: row.pattern } : {}),
          tags: ['personal'],
        }))
      }
      const result = await importBackup(data)
      const skipped = result.skipped > 0 ? ` ${result.skipped} rows skipped.` : ''
      setMessage(`Imported ${result.words} words.${skipped}`)
      await reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That file could not be imported.')
    }
  }

  async function onLookup(intoGerman: boolean) {
    setError(null)
    const source = (intoGerman ? form.translation : form.german).trim()
    if (!source) {
      setError(intoGerman ? 'Type an English word to look up.' : 'Type a German word to look up.')
      return
    }
    try {
      const found = await lookupTranslation(source, intoGerman)
      setForm(intoGerman ? { ...form, german: found } : { ...form, translation: found })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The lookup did not answer.')
    }
  }

  async function onHear(intoGerman: boolean) {
    setError(null)
    try {
      const heard = await listenOnce(intoGerman ? 'en-US' : 'de-DE')
      setForm(intoGerman ? { ...form, translation: heard } : { ...form, german: heard })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The microphone did not hear a word.')
    }
  }

  async function onRecord() {
    setError(null)
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop()
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record audio.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        setPendingAudio(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
        setClipNote('Recording ready. Save the word to keep it.')
        setRecording(false)
        recorderRef.current = null
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
      setClipNote('Recording. Tap Stop recording when you are done.')
    } catch {
      setError('The microphone could not start.')
    }
  }

  async function onExport() {
    const json = await exportBackup()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'pocketvoc-backup.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="screen words">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={() => void onBack()}>
          Back
        </button>
        <p className="count">{words.length} words</p>
      </header>
      <h1 className="title small">Word list</h1>
      <p className="quiet">Decks and review history stay on this phone. Export keeps a backup.</p>

      <div className="row-actions">
        <button type="button" className="ghost" onClick={() => void onExport()}>
          Export
        </button>
        <label className="ghost file">
          Import
          <input
            type="file"
            accept=".json,.csv,.txt,text/plain,text/csv,application/json"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void onImport(file)
            }}
          />
        </label>
      </div>

      <form className="add-form" ref={formRef} onSubmit={(event) => void onAdd(event)}>
        <h2>{editing ? 'Edit a word' : 'Add a word'}</h2>
        <label>
          German
          <input
            value={form.german}
            onChange={(event) => setForm({ ...form, german: event.target.value })}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </label>
        <label>
          English
          <input
            value={form.translation}
            onChange={(event) => setForm({ ...form, translation: event.target.value })}
          />
        </label>
        <div className="row-actions">
          <button type="button" className="ghost" onClick={() => void onHear(false)}>
            Hear German
          </button>
          <button type="button" className="ghost" onClick={() => void onLookup(false)}>
            German to English
          </button>
          <button type="button" className="ghost" onClick={() => void onLookup(true)}>
            English to German
          </button>
        </div>
        <label>
          Collection
          <input
            value={form.collection}
            onChange={(event) => setForm({ ...form, collection: event.target.value })}
            placeholder="Optional, such as Café"
          />
        </label>
        <div className="split">
          <label>
            Level
            <select
              value={form.level}
              onChange={(event) => setForm({ ...form, level: event.target.value as Level })}
            >
              {LEVELS.map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </label>
          <label>
            Type
            <select
              value={form.wordType}
              onChange={(event) => setForm({ ...form, wordType: event.target.value as WordType })}
            >
              {WORD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
        </div>
        {form.wordType === 'noun' && (
          <div className="split">
            <label>
              Article
              <select
                value={form.article}
                onChange={(event) => setForm({ ...form, article: event.target.value as Article })}
              >
                <option value="der">der</option>
                <option value="die">die</option>
                <option value="das">das</option>
              </select>
            </label>
            <label>
              Plural
              <input
                value={form.plural}
                onChange={(event) => setForm({ ...form, plural: event.target.value })}
                placeholder="die Entscheidungen"
              />
            </label>
          </div>
        )}
        {similar && <p className="note">Similar word already saved: {similar}.</p>}
        <fieldset className="levels topics">
          <legend>Topics</legend>
          {TOPICS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              className="chip"
              aria-pressed={form.topics.includes(topic.id)}
              onClick={() =>
                setForm({
                  ...form,
                  topics: form.topics.includes(topic.id)
                    ? form.topics.filter((id) => id !== topic.id)
                    : [...form.topics, topic.id],
                })
              }
            >
              {topic.label}
            </button>
          ))}
        </fieldset>
        <label>
          Pattern
          <input
            value={form.pattern}
            onChange={(event) => setForm({ ...form, pattern: event.target.value })}
            placeholder="etwas vermeiden"
          />
        </label>
        <label>
          Example
          <input
            value={form.sentence}
            onChange={(event) => setForm({ ...form, sentence: event.target.value })}
          />
        </label>
        <label>
          Example in English
          <input
            value={form.sentenceEn}
            onChange={(event) => setForm({ ...form, sentenceEn: event.target.value })}
          />
        </label>
        <label>
          Second example
          <input
            value={form.sentence2}
            onChange={(event) => setForm({ ...form, sentence2: event.target.value })}
          />
        </label>
        <label>
          Second example in English
          <input
            value={form.sentence2En}
            onChange={(event) => setForm({ ...form, sentence2En: event.target.value })}
          />
        </label>
        <label>
          Pronunciation
          <input
            value={form.ipa}
            onChange={(event) => setForm({ ...form, ipa: event.target.value })}
            placeholder="Only if you know the IPA"
            autoCapitalize="off"
          />
        </label>
        <label>
          Compound
          <input
            value={form.compound}
            onChange={(event) => setForm({ ...form, compound: event.target.value })}
            placeholder="Bahn + Hof"
          />
        </label>
        <div className="row-actions">
          <label className="ghost file">
            Picture
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) {
                  setPendingImage(file)
                  setClipNote('Picture ready. Save the word to keep it.')
                }
              }}
            />
          </label>
          <button type="button" className="ghost" onClick={() => void onRecord()}>
            {recording ? 'Stop recording' : 'Record'}
          </button>
        </div>
        {clipNote && <p className="quiet">{clipNote}</p>}
        {error && <p className="error">{error}</p>}
        {message && <p className="note">{message}</p>}
        {saved && (
          <div className="saved-row">
            <p className="note">Added {saved.label}.</p>
            <button type="button" className="ghost" onClick={() => onPractice(saved.id)}>
              Practice it
            </button>
          </div>
        )}
        <div className="row-actions">
          <button type="submit" className="primary">
            {editing ? 'Save changes' : 'Save word'}
          </button>
          {editing && (
            <button type="button" className="ghost" onClick={cancelEdit}>
              Cancel
            </button>
          )}
          {editing && (
            <button
              type="button"
              className="ghost"
              onClick={() => {
                if (!window.confirm('Reset the schedule for this word?')) return
                void resetCard(editing.id).then(() => setMessage('Schedule reset for this word.'))
              }}
            >
              Reset this card
            </button>
          )}
        </div>
      </form>

      <label className="search">
        Search
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Entscheidung, decision…"
        />
      </label>

      {query.trim() && visible.length === 0 && <p className="quiet">No words match that search.</p>}

      <ul className="word-list">
        {visible.map((word) => (
          <li key={word.id}>
            <button type="button" className="word-open" onClick={() => beginEdit(word)}>
              <p>{headword(word)}</p>
              <small>
                {word.level} · {word.translations.join(' / ')}
              </small>
            </button>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                if (!window.confirm(`Remove ${headword(word)} and its review history?`)) return
                void deleteWord(word.id).then(reload)
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="text-btn danger"
        onClick={() => {
          if (!window.confirm('Clear review history and schedule every word as new?')) return
          void resetScheduling().then(() => setMessage('Scheduling was reset.'))
        }}
      >
        Reset scheduling
      </button>
      <p className="quiet sample-hint">
        Import JSON, a spreadsheet (.csv), or Anki plain text (.txt). A row needs the German word and the English meaning. CSV can use headers german, translation, level, article, plural, pattern.
      </p>
    </section>
  )
}
