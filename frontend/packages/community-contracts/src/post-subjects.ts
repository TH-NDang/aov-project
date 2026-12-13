/**
 * What a post may be about besides the page it speaks for (spec 04, post subjects, ADR-057). The ids are those of
 * references: a Wiki entry's own id, the page of a circuit, an organization or a person, the competition, and the
 * registry's team or player.
 */
export const postSubjectKinds = [
  "hero",
  "item",
  "enchantment",
  "arcana",
  "spell",
  "mode",
  "circuit",
  "organization",
  "competition",
  "team",
  "player",
  "person",
] as const
export type PostSubjectKind = (typeof postSubjectKinds)[number]

/** A post names at most this many subjects. */
export const MAX_POST_SUBJECTS = 8

export type PostSubject = { kind: PostSubjectKind; id: string }

/** A subject as the service writes it, `kind:id`, the way a reference in running text names it. */
export const postSubjectKey = ({ kind, id }: PostSubject) => `${kind}:${id}`

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Reads `kind:id`; anything else, a kind a post cannot be about included, is null. */
export function readPostSubject(key: string): PostSubject | null {
  const colon = key.indexOf(":")
  const kind = key.slice(0, colon).toLowerCase()
  const id = key.slice(colon + 1)
  if (colon < 1 || !uuid.test(id) || !(postSubjectKinds as readonly string[]).includes(kind)) return null
  return { kind: kind as PostSubjectKind, id }
}

/** The subjects of a post the reader's app can tell apart, in the post's order. */
export const readPostSubjects = (keys: readonly string[] | undefined): PostSubject[] =>
  (keys ?? []).map(readPostSubject).filter((subject): subject is PostSubject => subject !== null)

/** Which posts Admin's post desk lists: all on show or hidden, those on show that name nothing, or hidden ones. */
export type PostShelf = "ALL" | "UNTAGGED" | "HIDDEN"

/** How many posts each shelf of Admin's post desk holds for one search. */
export type PostCounts = { all: number; untagged: number; hidden: number }
