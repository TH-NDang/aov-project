import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { FeedTopic } from "@aov/community-contracts"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { useStreamLocale } from "../../../components/stream-locale"
import { feedTopicsQuery } from "../../../lib/feed-queries"
import { postsAboutPath } from "../../../lib/posts-about"
import { useSubjectReferences } from "../../../lib/use-references"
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

/** What several voices talk about, in the side column: each leads to everything about it. */
export function FeedTopicList() {
  const { text } = useStreamLocale()
  const topics = useFeedTopics()
  if (!topics.length) return null
  return (
    <section className="hub-card" aria-labelledby="side-topics">
      <div className="hub-card-heading">
        <h2 id="side-topics" className="hub-card-title">
          {text("Đang được nói tới", "Talked about")}
        </h2>
      </div>
      <ul className="ft-list">
        {topics.map(({ topic, entity }) => (
          <li key={topic.subject}>
            <TopicLink topic={topic} entity={entity} size={36} counted />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The same in the feed itself, in a row, where there is no side column. */
export function FeedTopicRow() {
  const { text } = useStreamLocale()
  const topics = useFeedTopics()
  if (!topics.length) return null
  return (
    <section className="ft-row" aria-labelledby="feed-topics">
      <h2 id="feed-topics">{text("Đang được nói tới", "Talked about")}</h2>
      <ul>
        {topics.map(({ topic, entity }) => (
          <li key={topic.subject}>
            <TopicLink topic={topic} entity={entity} size={32} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function TopicLink({
  topic,
  entity,
  size,
  counted = false,
}: {
  topic: FeedTopic
  entity: EntityReference
  size: number
  counted?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const { videos, posts } = topic
  return (
    <Link className="ft-topic" to={postsAboutPath(topic.subject)}>
      <SubjectMark entity={entity} logos size={size} />
      <strong>{subjectName(entity, languageTag)}</strong>
      {counted && (
        <small>
          {videos
            ? text(`${videos} video`, videos === 1 ? "1 video" : `${videos} videos`)
            : text(`${posts} bài`, posts === 1 ? "1 post" : `${posts} posts`)}
        </small>
      )}
    </Link>
  )
}
