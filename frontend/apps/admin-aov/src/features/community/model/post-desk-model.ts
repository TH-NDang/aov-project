import type { CommunityPost } from "@aov/community-contracts"
import { MAX_POST_SUBJECTS, postSubjectKinds } from "@aov/community-contracts/post-subjects"
import type { EntityReference, RichTextNode } from "@aov/ui/lib/entity-rich-text"
import { namedReferences } from "@aov/ui/lib/named-references"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { readRunningText, type RunningTextReferences } from "@aov/ui/lib/running-text"

const subjectKinds: ReadonlySet<string> = new Set(postSubjectKinds)

/** Whether a post can be about what a name stands for: a skill, a country or a word of the glossary cannot. */
export const canBeSubject = (entity: { kind: string }) => subjectKinds.has(entity.kind)

export const subjectKeyOf = (entity: { kind: string; id: string }) => `${entity.kind}:${entity.id}`

/**
 * What a post names that it may be about and is not tagged with yet, each once in the order of the text: the names the
 * writer picked with "@" first, then the names recognized in the words.
 */
function untaggedNames(nodes: readonly RichTextNode[], tagged: readonly string[]): EntityReference[] {
  const { chosen, found } = namedReferences(nodes, canBeSubject)
  return [...chosen, ...found].filter((entity) => !tagged.includes(subjectKeyOf(entity)))
}

/** Names in the words of a post taken for its subjects when its title has none: more than a few is a list, not a topic. */
const FROM_WORDS = 4

/**
 * What a post seems to be about. A title says it, so its names are taken when it has some; `named` are all the names of
 * the post, those not taken included.
 */
export function suggestedSubjects(
  post: Pick<CommunityPost, "title" | "body">,
  references: RunningTextReferences | null,
): { taken: string[]; named: EntityReference[] } {
  if (!references) return { taken: [], named: [] }
  const namesIn = (text: string | null | undefined) =>
    text?.trim() ? untaggedNames(readRunningText(text, references), []) : []
  const inTitle = namesIn(post.title)
  const inWords = namesIn(post.body)
  const taken = inTitle.length ? inTitle.slice(0, MAX_POST_SUBJECTS) : inWords.slice(0, FROM_WORDS)
  const named = new Map([...inTitle, ...inWords].map((entity) => [subjectKeyOf(entity), entity]))
  return { taken: taken.map(subjectKeyOf), named: [...named.values()] }
}

/** What a post is called: its title, else its first line. */
export function postName(post: Pick<CommunityPost, "title" | "body">) {
  const first = post.title?.trim() || post.body.trim().split("\n")[0]
  return first ? referenceInputPlainText(first).trim() : "Bài không có chữ"
}
