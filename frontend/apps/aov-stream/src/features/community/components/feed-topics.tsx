import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { useStreamLocale } from "../../../components/stream-locale"
import { feedTopicsQuery } from "../../../lib/feed-queries"
import { postsAboutPath } from "../../../lib/posts-about"
import { useSubjectReferences } from "../../../lib/use-references"
import { FeedPart } from "./feed-part"
import { SubjectMark, subjectName } from "./subject-chip"
import "./feed-topics.css"

/** The heroes several voices talk about this week, named; none until both are read. */
function useFeedTopics() {
  const topics = useQuery(feedTopicsQuery).data?.items
  const named = useSubjectReferences(topics?.map(({ subject }) => subject))
  const entities = new Map(named.map((entity) => [`${entity.kind}:${entity.id}`, entity]))
  return (topics ?? []).flatMap((topic) => {
    const entity = entities.get(topic.subject)
    return entity ? [{ topic, entity }] : []
  })
}

/** What several voices talk about, as chips that each lead to everything about it; `row` swipes them in one line. */
export function FeedTopics({ row }: { row?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const topics = useFeedTopics()
  if (!topics.length) return null
  return (
    <FeedPart name={text("Đang được nói tới", "Talked about")}>
      <ul className="ft-topics" data-row={row || undefined}>
        {topics.map(({ topic, entity }) => (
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
