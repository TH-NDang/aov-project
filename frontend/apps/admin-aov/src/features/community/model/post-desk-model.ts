import { postSubjectKinds } from "@aov/community-contracts/post-subjects"
import type { EntityReference, RichTextNode } from "@aov/ui/lib/entity-rich-text"
import { namedReferences } from "@aov/ui/lib/named-references"

const subjectKinds: ReadonlySet<string> = new Set(postSubjectKinds)

/** Whether a post can be about what a name stands for: a skill, a country or a word of the glossary cannot. */
export const canBeSubject = (entity: { kind: string }) => subjectKinds.has(entity.kind)

export const subjectKeyOf = (entity: { kind: string; id: string }) => `${entity.kind}:${entity.id}`

/**
 * What a post names that it may be about and is not tagged with yet, each once in the order of the text: the names the
 * writer picked with "@" first, then the names recognized in the words.
 */
export function untaggedNames(nodes: readonly RichTextNode[], tagged: readonly string[]): EntityReference[] {
  const { chosen, found } = namedReferences(nodes, canBeSubject)
  return [...chosen, ...found].filter((entity) => !tagged.includes(subjectKeyOf(entity)))
}

/** The title and words of a post, where its names are looked for. */
export const postText = (post: { title?: string | null; body?: string | null }) =>
  [post.title, post.body].filter(Boolean).join("\n")
