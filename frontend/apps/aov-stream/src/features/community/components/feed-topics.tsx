import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { useStreamLocale } from "../../../components/stream-locale"
import { feedTopicsQuery } from "../../../lib/feed-queries"
import { postsAboutPath } from "../../../lib/posts-about"
import { wikiCatalogQuery } from "../../../lib/reference-api"
import { useSubjectReferences } from "../../../lib/use-references"
import { FeedPart } from "./feed-part"
import { SubjectMark, subjectName } from "./subject-chip"
import "./feed-topics.css"

/** Chips held while the topics are read. */
const PLACES = 6

/** The heroes several voices talk about this week, named; undefined until the topics and the names, read side by side. */
function useFeedTopics() {
  const { languageTag } = useStreamLocale()
  const topics = useQuery(feedTopicsQuery)
  const names = useQuery(wikiCatalogQuery(languageTag))
  const items = topics.data?.items ?? []
  const named = useSubjectReferences(items.map(({ subject }) => subject))
  if (topics.isPending || (items.length > 0 && !named.length && names.isPending)) return undefined
  const entities = new Map(named.map((entity) => [`${entity.kind}:${entity.id}`, entity]))
  return items.flatMap((topic) => {
    const entity = entities.get(topic.subject)
    return entity ? [{ topic, entity }] : []
  })
}

/** What several voices talk about, as chips that each lead to everything about it; `row` swipes them in one line. */
export function FeedTopics({ row }: { row?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const topics = useFeedTopics()
  if (topics?.length === 0) return null
  return (
    <FeedPart name={text("Đang được nói tới", "Talked about")}>
      <ul className="ft-topics" data-row={row || undefined}>
        {!topics &&
          Array.from({ length: PLACES }, (_, at) => (
            <li key={at} className="hub-skeleton ft-topic ft-ghost" aria-hidden="true" />
          ))}
        {topics?.map(({ topic, entity }) => (
          <li key={topic.subject}>
            <Link className="ft-topic" to={postsAboutPath(topic.subject)}>
              <SubjectMark entity={entity} logos size={row ? 32 : 28} />
              <strong>{subjectName(entity, languageTag)}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </FeedPart>
  )
}
