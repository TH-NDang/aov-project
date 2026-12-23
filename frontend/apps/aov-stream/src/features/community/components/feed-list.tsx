import { Fragment } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { MoreRows } from "../../../components/more-rows"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowedIds } from "../../../lib/community-queries"
import { activePagesQuery, feedVideosQuery } from "../../../lib/feed-queries"
import { CREATORS_PATH } from "../../../lib/people-lists"
import { useCommunitySession } from "../../../lib/stream-auth"
import { useNow } from "../../../lib/use-now"
import { feedParts, isNew, videoParts, type FeedPart } from "../model/feed-order"
import { PostCard } from "./community-post"
import { FeedPart as Part } from "./feed-part"
import { FeedTopicRow } from "./feed-topics"
import { usePostDetail } from "./post-detail"
import { ShortsRow } from "./shorts-row"
import { VideoEntry } from "./video-entry"
import { VideoLine } from "./video-line"
import "./feed-list.css"

/** The posts of the feed as the reader sees them, or those about one subject. */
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
  })
}

/**
 * The feed in one column, without tabs: posts lead, the official pages' first, and after every few of them comes a
 * part made of videos (`feedParts`). Once the posts end the videos go on. With `about` it holds what is said and shown
 * of one subject.
 */
export function FeedList({ about }: { about?: string }) {
  const { text } = useStreamLocale()
  const followed = useFollowedIds()
  const now = useNow()
  const detail = usePostDetail()
  const posts = useFeedPosts(about)
  const videos = useInfiniteQuery(feedVideosQuery("VIDEO", about))
  const shorts = useInfiniteQuery(feedVideosQuery("SHORT", about))
  const pages = useQuery(activePagesQuery).data?.items
  const items = posts.data?.pages.flatMap((page) => page.items) ?? []
  const newest = shorts.data?.pages[0]?.items

  // Posts alone still make a feed, so only their failure stops it; videos that cannot be read are left out.
  if (posts.isPending || videos.isPending) return <FeedLoading />
  if (posts.isLoadingError)
    return (
      <div className="hub-state" role="alert">
        <h3>{text("Chưa tải được bảng tin", "The feed could not be loaded")}</h3>
        <p>{posts.error.message}</p>
        <button className="cp-button" onClick={() => void posts.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  const parts = feedParts(
    items,
    !posts.hasNextPage,
    videoParts(videos.data?.pages.map((page) => page.items) ?? [], {
      shorts: shorts.isPending || !!newest?.length,
      creators: !about,
    }),
  )
  if (!parts.length) return <NothingYet about={!!about} />

  const official = new Set(pages?.filter((page) => page.official).map(({ id }) => id))
  const draw = (part: FeedPart) => {
    if (part.kind === "video") return <VideoEntry video={part.video} besides={about} />
    if (part.kind === "shorts")
      return (
        <Part name="Shorts">
          <ShortsRow shorts={newest} about={about} />
        </Part>
      )
    if (part.kind === "creators")
      return (
        <Part
          name={text("Nhà sáng tạo vừa đăng", "New from creators")}
          more={{ to: CREATORS_PATH, label: text("Xem thêm", "See more") }}
        >
          <div className="fl-creators">
            {part.videos.map((video) => (
              <VideoLine key={video.id} video={video} />
            ))}
          </div>
        </Part>
      )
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
        {parts.map((part, at) => (
          <Fragment key={keyOf(part)}>
            {draw(part)}
            {at === 0 && !about && <FeedTopicRow />}
          </Fragment>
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

const keyOf = (part: FeedPart) =>
  part.kind === "post" ? `post:${part.item.post.id}` : part.kind === "video" ? `video:${part.video.id}` : part.kind

function FeedLoading() {
  const { text } = useStreamLocale()
  return (
    <div className="ps-list" role="status" aria-label={text("Đang tải bảng tin", "Loading the feed")}>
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
