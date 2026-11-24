export interface UndoMark {
  wordId: string
  requeuedAt: number | null
}

export function queueAfterUndo(queue: readonly string[], mark: UndoMark): string[] {
  if (mark.requeuedAt === null) return [...queue]
  if (queue[mark.requeuedAt] !== mark.wordId) return [...queue]
  const next = queue.slice()
  next.splice(mark.requeuedAt, 1)
  return next
}
