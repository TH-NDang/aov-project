import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import type { FeedPost, FeedVideo, PageSlice, SeenItem } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import owlMark from "../../../assets/stream-owl.svg"
import { TimeAgo } from "../../../components/community-ui"
import { MoreRows } from "../../../components/more-rows"
import { PageMark } from "../../../components/page-mark"
import { StoredPicture } from "../../../components/stored-picture"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { communityApi } from "../../../lib/community-api"
import { communityKeys, type HistoryKind } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { videoPath } from "../../../lib/video-paths"
import { watchedVideos } from "../../../lib/watched-videos"
import { feedVideoTitle } from "../model/feed-video"
import { pinnedSummary } from "../model/post-form"
import { VideoCorner, VideoPicture } from "./channel-video-card"
import { DayParts } from "./day-parts"
import { AuthorMark } from "./post-comments"
import "./account-history.css"

type Slices = InfiniteData<PageSlice<SeenItem>>

const kinds: [HistoryKind | undefined, readonly [string, string]][] = [
  [undefined, ["Tất cả", "All"]],
  ["posts", ["Bài viết", "Posts"]],
  ["videos", ["Video", "Videos"]],
]

/**
 * What the reader read and watched (ADR-093), the latest first under the days of it: every line opens its post or its
 * video, which goes on from where it was left. A line is taken out in place, and all of them at once after a question.
 */
export function AccountHistory() {
  const { text } = useStreamLocale()
  const { status, revision } = useCommunitySession()
  const client = useQueryClient()
  const [kind, setKind] = useState<HistoryKind>()
  const [asking, setAsking] = useState(false)
  const seen = useInfiniteQuery({
    queryKey: communityKeys.history(revision, kind),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.history(kind, pageParam),
    getNextPageParam: nextPageOf,
    enabled: status === "authenticated",
  })
  // What was taken out leaves at once; the lists are read again after it, as every later page moved up.
  const without = (gone: (item: SeenItem) => boolean) =>
    client.setQueriesData<Slices>(
      { queryKey: communityKeys.historyAll },
      (lists) =>
        lists && {
          ...lists,
          pages: lists.pages.map((page) => ({ ...page, items: page.items.filter((item) => !gone(item)) })),
        },
    )
  const again = () => client.invalidateQueries({ queryKey: communityKeys.historyAll })
  const forget = useMutation({
    mutationFn: ({ post, video }: SeenItem) =>
      post ? communityApi.forgetSeen("posts", post.post.id) : communityApi.forgetSeen("videos", video!.id),
    onMutate: async (item) => {
      await client.cancelQueries({ queryKey: communityKeys.historyAll })
      without((other) => keyOf(other) === keyOf(item))
    },
    onSuccess: (_, { video }) => {
      if (video) watchedVideos.forget(video.id)
    },
    onSettled: again,
  })
  const clear = useMutation({
    mutationFn: communityApi.clearHistory,
    onSuccess: () => {
      watchedVideos.forget()
      without(() => true)
      setAsking(false)
      return again()
    },
  })
  const items = seen.data?.pages.flatMap((page) => page.items) ?? []
  const failed = forget.error ?? clear.error
  return (
    <section className="cp-section" aria-labelledby="account-history">
      <div className="tn-heading" data-flush="">
        <h2 id="account-history">{text("Đã xem", "History")}</h2>
        {items.length > 0 && (
          <button type="button" aria-expanded={asking} onClick={() => setAsking(!asking)}>
            {text("Xóa hết", "Clear all")}
          </button>
        )}
      </div>
      {asking && (
        <div className="cp-confirm" role="group" aria-label={text("Xóa hết lịch sử xem", "Clear the history")}>
          <p>
            {text(
              "Xóa hết bài viết và video đã xem? Không lấy lại được.",
              "Clear every post and video? This cannot be undone.",
            )}
          </p>
          <div className="cp-actions">
            <button className="cp-button cp-danger" disabled={clear.isPending} onClick={() => clear.mutate()}>
              {text("Xóa hết", "Clear all")}
            </button>
            <button className="cp-button cp-quiet" onClick={() => setAsking(false)}>
              {text("Hủy", "Cancel")}
            </button>
          </div>
        </div>
      )}
      {failed && (
        <p className="cp-error" role="alert">
          {failed.message}
        </p>
      )}
      <div className="hub-pills" role="group" aria-label={text("Loại", "Kind")}>
        {kinds.map(([value, label]) => (
          <button key={label[1]} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>
            {text(...label)}
          </button>
        ))}
      </div>
      {seen.isPending && <MoreRows count={5} height={72} />}
      {seen.isLoadingError && <p className="cp-error">{seen.error.message}</p>}
      {seen.data && !items.length && !seen.hasNextPage && (
        <div className="ac-blank">
          <img src={owlMark} alt="" width={48} height={48} />
          <p>
            {kind === "posts"
              ? text("Chưa có bài viết nào.", "No posts yet.")
              : kind === "videos"
                ? text("Chưa có video nào.", "No videos yet.")
                : text("Bài viết và video bạn xem sẽ nằm ở đây.", "Posts and videos you see will be here.")}
          </p>
        </div>
      )}
      <DayParts items={items} at={(item) => item.seenAt}>
        {(part) => (
          <ul className="ah-list">
            {part.map((item) => (
              <li key={keyOf(item)}>
                <SeenLine item={item} onForget={() => forget.mutate(item)} />
              </li>
            ))}
          </ul>
        )}
      </DayParts>
      <InfiniteScroll
        query={seen}
        label={text("Đang tải thêm", "Loading more")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
        placeholder={<MoreRows count={2} height={72} />}
      />
    </section>
  )
}

const keyOf = ({ post, video }: SeenItem) => post?.post.id ?? video?.id ?? ""

function SeenLine({ item, onForget }: { item: SeenItem; onForget: () => void }) {
  const { text } = useStreamLocale()
  if (item.video) return <Line {...videoLine(item.video)} seenAt={item.seenAt} onForget={onForget} />
  if (item.post) return <Line {...postLine(item.post, text)} seenAt={item.seenAt} onForget={onForget} />
  return null
}

type LineWords = {
  to: string
  picture: ReactNode
  title: string
  /** The picture and the name of the writer or the channel. */
  mark: ReactNode
  by: string
}

const videoLine = (video: FeedVideo): LineWords => ({
  to: videoPath(video),
  picture: (
    <>
      <VideoPicture videoId={video.id} sharp={false} />
      <VideoCorner video={video} watched />
    </>
  ),
  title: feedVideoTitle(video),
  mark: <StreamImage src={video.channel.avatarUrl} name={video.channel.name} className="ah-mark" />,
  by: video.channel.name,
})

/** A post without a picture shows its writer in the place of one. */
function postLine({ post, page }: FeedPost, text: (vi: string, en: string) => string): LineWords {
  const { picture, headline } = pinnedSummary(post)
  const byPage = post.asPage && page
  const by = byPage ? page.name : post.authorName
  const mark = (size: number) =>
    byPage ? (
      <PageMark kind={page.kind} code={page.code} name={page.name} url={page.avatarUrl} size={size} />
    ) : (
      <AuthorMark name={post.authorName} profileKey={post.authorProfileKey} />
    )
  return {
    to: `/posts/${post.id}`,
    picture: picture ? <StoredPicture src={picture} alt="" /> : <span className="ah-writer">{mark(44)}</span>,
    title: headline || text(`Bài viết của ${by}`, `Post by ${by}`),
    mark: picture ? <span className="ah-mark">{mark(20)}</span> : <StreamIcon name="feed" size={14} />,
    by,
  }
}

function Line({
  to,
  picture,
  title,
  mark,
  by,
  seenAt,
  onForget,
}: LineWords & { seenAt: string; onForget: () => void }) {
  const { text } = useStreamLocale()
  return (
    <article className="ah-line">
      <span className="ah-picture" aria-hidden="true">
        {picture}
      </span>
      <div className="ah-words">
        <h4>
          <Link to={to}>{title}</Link>
        </h4>
        <p>
          {mark}
          <span>{by}</span>
          <TimeAgo value={seenAt} />
        </p>
      </div>
      <Tip label={text("Xóa khỏi Đã xem", "Remove from history")}>
        <button
          type="button"
          className="ah-forget"
          onClick={onForget}
          aria-label={text(`Xóa khỏi Đã xem: ${title}`, `Remove from history: ${title}`)}
        >
          <StreamIcon name="close" size={16} />
        </button>
      </Tip>
    </article>
  )
}
