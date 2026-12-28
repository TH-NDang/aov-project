import { Fragment, type ReactNode } from "react"
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { MoreRows } from "../../../components/more-rows"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowedIds } from "../../../lib/community-queries"
import { activePagesQuery, feedVideosQuery } from "../../../lib/feed-queries"
import { useCommunitySession } from "../../../lib/stream-auth"
import { useNow } from "../../../lib/use-now"
import {
  BESIDE,
  feedEntries,
  isNew,
  withRows,
  type FeedPart as Part,
  type FeedRow as FeedRowName,
} from "../model/feed-order"
import { PostCard } from "./community-post"
import { FeedCreators, FeedShorts } from "./feed-rows"
import { FeedTopics } from "./feed-topics"
import { OtherRegions } from "./other-regions"
import { usePostDetail } from "./post-detail"
import { VideoEntry } from "./video-entry"
import "./feed-list.css"

/**
 * The posts of the feed as the reader sees them, or those about one subject. While a reader is being signed in they are
 * everyone's, and stay until the reader's own order has come.
 */
function useFeedPosts(about: string | undefined) {
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  return useInfiniteQuery({
    queryKey: communityKeys.feed(signedIn ? session.revision : 0, about),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      (signedIn ? communityApi.feed : communityApi.posts)({
        ...(about ? { about } : {}),
        page: String(pageParam),
        size: "10",
      }),
    getNextPageParam: nextPageOf,
    placeholderData: keepPreviousData,
  })
}

/**
 * The feed's list, without tabs: posts, the official pages' first, and a video of the official channels after every
 * fourth, which go on once the posts end. What stands beside it on a wide screen (`FeedLane`) has fixed places in it
 * elsewhere (`withRows`). With `about` it holds what is said and shown of one subject, by anyone. `shown` are the videos
 * of the rows above it, which are not repeated; undefined while they are read.
 */
export function FeedList({ about, shown }: { about?: string; shown?: ReadonlySet<string> }) {
  const { text } = useStreamLocale()
  const followed = useFollowedIds()
  const now = useNow()
  const detail = usePostDetail()
  const posts = useFeedPosts(about)
  const videos = useInfiniteQuery(feedVideosQuery("VIDEO", about ? { about } : { official: true }))
  const pages = useQuery(activePagesQuery).data?.items
  const items = posts.data?.pages.flatMap((page) => page.items) ?? []

  // Posts alone still make a feed, so only their failure stops it; videos that cannot be read are left out.
  if (posts.isPending || videos.isPending || (!about && !shown)) return <FeedLoading />
  if (posts.isLoadingError)
    return (
      <div className="hub-state" role="alert">
        <h3>{text("Chưa tải được bài viết", "The posts could not be loaded")}</h3>
        <p>{posts.error.message}</p>
        <button className="cp-button" onClick={() => void posts.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  const entries = feedEntries(items, !posts.hasNextPage, videos.data?.pages.map((page) => page.items) ?? [], shown)
  if (!entries.length && about) return <NothingYet about />

  const official = new Set(pages?.filter((page) => page.official).map(({ id }) => id))
  const draw = (part: Part) => {
    if (part.kind === "video") return <VideoEntry video={part.video} besides={about} />
    if (part.kind === "row") return <FeedRow row={part.row} about={about} />
    const { post, page } = part.item
    return (
      <PostCard
        post={post}
        page={page}
        role=""
        following={followed}
        opens={detail.open && (() => detail.open!(post.id))}
        besides={about}
        lead={!about && post.asPage && !!page && official.has(page.id) && isNew(post.createdAt, now)}
      />
    )
  }
  const opened = detail.openId ? items.find(({ post }) => post.id === detail.openId) : undefined
  return (
    <>
      <div className="ps-list" data-feed="">
        {withRows(entries, about ? SUBJECT_ROWS : undefined).map((part) => (
          <Fragment key={keyOf(part)}>{draw(part)}</Fragment>
        ))}
      </div>
      {opened && (
        <PostCard
          post={opened.post}
          page={opened.page}
          role=""
          following={followed}
          detail={detail.back}
          besides={about}
        />
      )}
      <InfiniteScroll
        query={posts.hasNextPage ? posts : videos}
        placeholder={<MoreRows count={2} height={168} />}
        label={text("Đang tải thêm", "Loading more")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </>
  )
}

/** The feed about one subject has its Shorts in the list on every screen; the column beside it is not about it. */
const SUBJECT_ROWS = [[1, "shorts"]] as const

const ROWS: Record<FeedRowName, () => ReactNode> = {
  topics: () => <FeedTopics row />,
  creators: () => <FeedCreators />,
  shorts: () => <FeedShorts />,
  regions: () => <OtherRegions />,
}

/** A row of the list; one that has a place beside the list is drawn only where there is no column for it (feed-rows.css). */
function FeedRow({ row, about }: { row: FeedRowName; about?: string }) {
  if (about) return <FeedShorts about={about} />
  return (
    <div className="fr-row" data-beside={BESIDE.has(row) || undefined}>
      {ROWS[row]()}
    </div>
  )
}

const keyOf = (part: Part) =>
  part.kind === "post" ? `post:${part.item.post.id}` : part.kind === "video" ? `video:${part.video.id}` : part.row

function FeedLoading() {
  const { text } = useStreamLocale()
  return (
    <div className="ps-list" role="status" aria-label={text("Đang tải bài viết", "Loading the posts")}>
      {Array.from({ length: 3 }, (_, at) => (
        <div key={at} className="hub-skeleton fl-ghost" />
      ))}
    </div>
  )
}

function NothingYet({ about }: { about: boolean }) {
  const { text } = useStreamLocale()
  return (
    <div className="hub-state">
      <h3>
        {about ? text("Chưa có gì về mục này", "Nothing about this yet") : text("Chưa có gì mới", "Nothing new yet")}
      </h3>
      <p>
        {text(
          "Bài viết và video sẽ xuất hiện tại đây ngay khi được đăng.",
          "Posts and videos will appear here as soon as they are posted.",
        )}
      </p>
    </div>
  )
}
