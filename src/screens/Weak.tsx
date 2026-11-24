import type { PracticePlan } from '../lib/types.ts'

export function Weak({
  plan,
  onBack,
  onPractice,
}: {
  plan: PracticePlan
  onBack: () => void
  onPractice: (wordIds: string[]) => void
}) {
  return (
    <section className="screen">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          Back
        </button>
        <p className="count">{plan.weak.length}</p>
      </header>
      <h1 className="title small">Needs work</h1>
      {plan.weak.length === 0 ? (
        <p className="quiet">No word has slipped twice yet.</p>
      ) : (
        <ul className="word-list">
          {plan.weak.map((item) => (
            <li key={item.wordId}>
              <p>
                {item.label}
                <small>
                  {item.lapses} {item.lapses === 1 ? 'lapse' : 'lapses'}
                </small>
              </p>
            </li>
          ))}
        </ul>
      )}
      {plan.weakIds.length > 0 && (
        <button type="button" className="primary" onClick={() => onPractice(plan.weakIds)}>
          Practice these words
        </button>
      )}
    </section>
  )
}
