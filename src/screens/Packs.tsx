import { useState } from 'react'
import { addPack } from '../lib/db.ts'
import { PACKS } from '../lib/packs.ts'

export function Packs({ onBack }: { onBack: () => Promise<void> }) {
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  return (
    <section className="screen">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={() => void onBack()}>
          Back
        </button>
        <p className="mark-sub">Packs</p>
      </header>
      <h1 className="title small">Add a pack</h1>
      <p className="quiet">Words you already have are left as they are.</p>
      {PACKS.map((pack) => (
        <article key={pack.id} className="pack">
          <h2>{pack.title}</h2>
          <p className="quiet">{pack.blurb}</p>
          <p className="quiet">{pack.words.length} words</p>
          <button
            type="button"
            className="primary"
            disabled={busy === pack.id}
            onClick={() => {
              setBusy(pack.id)
              void addPack(pack.id)
                .then((result) => setNote(result.added === 0 ? `${pack.title} was already in the deck.` : `Added ${result.added} from ${pack.title}.`))
                .catch((cause: unknown) => setNote(cause instanceof Error ? cause.message : 'The pack could not be added.'))
                .finally(() => setBusy(null))
            }}
          >
            Add {pack.title}
          </button>
        </article>
      ))}
      {note && <p className="note">{note}</p>}
    </section>
  )
}
