import { useEffect, useState } from 'react'
import { addCapturedWords } from '../lib/db.ts'
import { splitSentence, type SentencePiece } from '../lib/sentence.ts'
import type { Level, Settings } from '../lib/types.ts'

interface DraftPiece extends SentencePiece {
  translation: string
  keep: boolean
}

export function Capture({
  settings,
  onBack,
}: {
  settings: Settings
  onBack: () => Promise<void>
}) {
  const [sentence, setSentence] = useState('')
  const [image, setImage] = useState<Blob | undefined>(undefined)
  const [preview, setPreview] = useState<string | null>(null)
  const [pieces, setPieces] = useState<DraftPiece[] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function split() {
    setError(null)
    setNote(null)
    const next = splitSentence(sentence).map((piece) => ({ ...piece, translation: '', keep: true }))
    if (next.length === 0) {
      setPieces(null)
      setError('No words were left after splitting that sentence.')
      return
    }
    setPieces(next)
  }

  async function onPhoto(file: File) {
    setError(null)
    if (preview) URL.revokeObjectURL(preview)
    setImage(file)
    setPreview(URL.createObjectURL(file))
    const detector = (window as Window & { TextDetector?: new () => { detect: (source: ImageBitmap) => Promise<{ rawValue: string }[]> } })
      .TextDetector
    if (!detector) {
      setNote('Type the German sentence from the photo. This browser cannot read it automatically.')
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      const lines = await new detector().detect(bitmap)
      const text = lines.map((line) => line.rawValue).join(' ').trim()
      if (text) setSentence(text)
      else setNote('No German text was read. Type the sentence from the photo.')
    } catch {
      setNote('The photo could not be read. Type the sentence instead.')
    }
  }

  async function save() {
    const chosen = (pieces ?? []).filter((piece) => piece.keep)
    if (chosen.length === 0) {
      setError('Keep at least one word.')
      return
    }
    if (chosen.some((piece) => piece.translation.trim() === '')) {
      setError('Add an English meaning for each word you keep.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const level: Level = settings.levels[0] ?? 'A1'
      const result = await addCapturedWords(chosen, sentence, level, image)
      setNote(
        result.added === 0
          ? 'Those words were already in the deck.'
          : `Added ${result.added} word${result.added === 1 ? '' : 's'}.`,
      )
      if (result.added > 0) {
        setPieces(null)
        setSentence('')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The words could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="screen">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={() => void onBack()}>
          Back
        </button>
        <p className="mark-sub">Sentence</p>
      </header>
      <h1 className="title small">Add words from a sentence</h1>
      <p className="quiet">Paste a line, or photograph one. You confirm each word before it joins the deck.</p>
      {preview && <img className="capture-photo" src={preview} alt="The sentence you photographed" />}
      <label className="ghost file">
        Photograph
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void onPhoto(file)
          }}
        />
      </label>
      <label>
        German sentence
        <textarea value={sentence} onChange={(event) => setSentence(event.target.value)} rows={3} />
      </label>
      <button type="button" className="primary" disabled={sentence.trim() === ''} onClick={split}>
        Split into words
      </button>
      {pieces && (
        <ul className="piece-list">
          {pieces.map((piece, index) => (
            <li key={`${piece.german}-${index}`}>
              <label className="toggle-line">
                <input
                  type="checkbox"
                  checked={piece.keep}
                  onChange={(event) =>
                    setPieces((current) =>
                      current?.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, keep: event.target.checked } : item,
                      ) ?? null,
                    )
                  }
                />
                {piece.article ? `${piece.article} ${piece.german}` : piece.german}
              </label>
              <input
                value={piece.translation}
                placeholder="English"
                onChange={(event) =>
                  setPieces((current) =>
                    current?.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, translation: event.target.value } : item,
                    ) ?? null,
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
      {pieces && (
        <button type="button" className="primary" disabled={busy} onClick={() => void save()}>
          Save kept words
        </button>
      )}
      {error && <p className="error">{error}</p>}
      {note && <p className="note">{note}</p>}
    </section>
  )
}
