import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { CommunityPost } from "@aov/community-contracts"
import { REACTIONS, reactionEmoji, reactionLabels } from "@aov/community-contracts/reactions"
import { formatNumber } from "@/lib/text"
import { postDeskApi, postDeskKeys } from "../api/post-desk-api"
import { PostFigures, type FigureChoice } from "./post-figures"
import "./one-figures.css"

/** The figures of one post; its likes since it was written are told by their faces. */
export function OneFigures({
  actorKey,
  choice,
  post,
}: {
  actorKey: string
  choice: FigureChoice
  post: CommunityPost
}) {
  const { days, measure } = choice
  const read = useQuery({
    queryKey: postDeskKeys.figures(actorKey, days, post.id),
    queryFn: () => postDeskApi.figures(days, post.id),
    placeholderData: keepPreviousData,
  })
  const faces = REACTIONS.filter((kind) => post.reactions?.[kind])
  return (
    <PostFigures
      read={read}
      choice={choice}
      low
      allTime={
        measure === "VIEWS" ? (
          formatNumber(post.views ?? 0)
        ) : (
          <span className="onf-likes">
            {formatNumber(post.likes)}
            {faces.map((kind) => (
              <span key={kind} className="onf-face" title={reactionLabels[kind][0]}>
                {reactionEmoji[kind]} {formatNumber(post.reactions![kind]!)}
              </span>
            ))}
          </span>
        )
      }
    />
  )
}
