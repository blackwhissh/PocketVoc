const PAGES = [
  {
    title: 'Articles',
    body: 'der, die, and das are part of the noun. Learn them with the word. In the plural, most nouns use die.',
  },
  {
    title: 'Word order',
    body: 'A plain statement puts the verb in second position: Ich trinke Kaffee. After weil, dass, or obwohl, the verb goes to the end.',
  },
  {
    title: 'Cases',
    body: 'Nominative is the subject. Accusative is often the thing you act on. Dative is often the person you give something to. The article changes with the case.',
  },
] as const

export function Grammar({ onBack }: { onBack: () => void }) {
  return (
    <section className="screen">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          Back
        </button>
        <p className="mark-sub">Grammar</p>
      </header>
      <h1 className="title small">Short notes</h1>
      {PAGES.map((page) => (
        <article key={page.title} className="pack">
          <h2>{page.title}</h2>
          <p className="quiet">{page.body}</p>
        </article>
      ))}
    </section>
  )
}
