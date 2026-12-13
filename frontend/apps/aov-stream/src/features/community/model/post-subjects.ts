import { MAX_POST_SUBJECTS, postSubjectKinds } from "@aov/community-contracts/post-subjects"
import type { EntityReference, RichTextNode } from "@aov/ui/lib/entity-rich-text"

/** The feed of the posts about one subject (`kind:id`), where "More posts about" leads. */
export const postsAboutPath = (key: string) => `/?${new URLSearchParams({ about: key })}`

const subjectKinds: ReadonlySet<string> = new Set(postSubjectKinds)

/** Whether a post can be about what a name stands for: a skill, a country or a word of the glossary cannot. */
export const canBeSubject = (entity: { kind: string }) => subjectKinds.has(entity.kind)

export const subjectKeyOf = (entity: { kind: string; id: string }) => `${entity.kind}:${entity.id}`

/**
 * What a text names that a post can be about, each once, in the order of the text: `chosen` were picked with "@" and
 * become subjects by themselves; `found` are names the text has, which the writer may add with one tap.
 */
export function namedInText(nodes: readonly RichTextNode[]) {
  const chosen: EntityReference[] = []
  const found: EntityReference[] = []
  const seen = new Set<string>()
  const walk = (list: readonly RichTextNode[]) => {
    for (const node of list) {
      if (node.type === "reference") {
        const key = subjectKeyOf(node.entity)
        if (!canBeSubject(node.entity) || seen.has(key)) continue
        seen.add(key)
        ;(node.manual ? chosen : found).push(node.entity)
      } else if ("children" in node) walk(node.children)
    }
  }
  walk(nodes)
  return { chosen, found }
}

/** The subjects named on purpose in a text, with "@", as `kind:id`, each once in the order of the text. */
export const markedSubjects = (text: string) => [
  ...new Set(
    [...text.matchAll(/<ref=([a-z]+):([\w.-]+)>/gi)]
      .map(([, kind, id]) => ({ kind: kind.toLowerCase(), id }))
      .filter(canBeSubject)
      .map(subjectKeyOf),
  ),
]

/**
 * The subjects after the text changed from `before` to `after`: a name just picked with "@" joins them at the end, up
 * to the most a post can have. One the writer took off stays off while its name stays in the text.
 */
export function withMarked(subjects: readonly string[], before: string, after: string) {
  const known = new Set(markedSubjects(before))
  const added = markedSubjects(after).filter((key) => !known.has(key))
  return added.length ? [...new Set([...subjects, ...added])].slice(0, MAX_POST_SUBJECTS) : [...subjects]
}
