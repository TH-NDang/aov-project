/** A comment as the list reads it: its own id and the comment it answers, if any. */
type Threaded = { id: string; parentId?: string | null }

/**
 * Comments in their threads, one level deep: each comment that answers none, with the answers to it in their order. An
 * answer whose comment is not in the list (not loaded yet, or gone) stands on its own rather than vanishing.
 */
export function commentThreads<T extends Threaded>(rows: readonly T[]) {
  const roots = new Set(rows.filter((row) => !row.parentId).map((row) => row.id))
  const answers = new Map<string, T[]>()
  for (const row of rows)
    if (row.parentId && roots.has(row.parentId)) answers.set(row.parentId, [...(answers.get(row.parentId) ?? []), row])
  return rows
    .filter((row) => !row.parentId || !roots.has(row.parentId))
    .map((comment) => ({ comment, replies: answers.get(comment.id) ?? [] }))
}

/** What a reply answers: the thread's first comment, and the name of the one being answered. */
export const replyTarget = (comment: Threaded & { authorName: string }) => ({
  id: comment.parentId || comment.id,
  name: comment.authorName,
})
