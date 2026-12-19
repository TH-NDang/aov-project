import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CommunityProfile, PageCard, PageRole, PostKind } from "@aov/community-contracts"
import { MoreRows } from "../../../components/more-rows"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { PostCard } from "./community-post"
import { PostComposer } from "./post-composer"
import { PinnedPost } from "./pinned-post"
import { usePostDetail } from "./post-detail"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"

/**
 * The page as its posts name it. The profile or manager around the feed has usually loaded the page already, so it is
 * read from there before asking the service.
 */
function usePageCard(pageId: string, avatarUrl?: string | null): PageCard | undefined {
  const client = useQueryClient()
  const page = useQuery({
    queryKey: communityKeys.publicPage(pageId),
    queryFn: () => communityApi.page(pageId),
    initialData: () =>
      [
        ...client.getQueriesData<CommunityProfile>({ queryKey: communityKeys.publicPageAll }),
        ...client.getQueriesData<CommunityProfile>({ queryKey: communityKeys.managedPageAll }),
      ]
        .map(([, data]) => data)
        .find((data) => data?.id === pageId),
    staleTime: 60_000,
    retry: false,
  })
  if (!page.data) return undefined
  const { id, code, kind, content, represented } = page.data
  return {
    id,
    code,
    kind,
    name: content?.name || code,
    avatarUrl: content?.avatarUrl || avatarUrl,
    represented,
    country: content?.country ?? null,
  }
}

/**
 * The posts of one page as its journal, with a composer for signed-in viewers. `kind` limits the list to one post
 * kind and `skip` leaves one out; signed-in readers get their personal feed filtered here so their likes and drafts
 * stay correct. With `limit` it is a preview: the newest few, no composer, nothing more to load, and nothing at all
 * while the page has none. `about` is the subject the page speaks for (`kind:id`): its own posts are about it anyway,
 * so they leave that chip out.
 */
export function CommunityFeed({
  pageId,
  pageName,
  role,
  manage = false,
  kind,
  skip,
  limit,
  avatarUrl,
  composer = true,
  about,
}: {
  pageId: string
  pageName: string
  role: PageRole | ""
  manage?: boolean
  kind?: PostKind
  skip?: PostKind
  limit?: number
  /** The picture the posts show for a page without one of its own, such as its channel's. */
  avatarUrl?: string | null
  composer?: boolean
  about?: string
}) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const page = usePageCard(pageId, avatarUrl)
  const personal = !manage && session.status === "authenticated"
  // A preview that leaves a kind out asks for a few more, so that it still fills when that kind is among the newest.
  const size = limit ? (skip ? limit * 4 : limit) : 20
  const posts = useInfiniteQuery({
    queryKey: communityKeys.pagePosts(session.revision, pageId, manage, kind, size),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      communityApi.pagePosts(
        pageId,
        { page: String(pageParam), size: String(size), ...(kind && !manage && !personal ? { kind } : {}) },
        { manage, personal },
      ),
    getNextPageParam: nextPageOf,
  })
  const items = (posts.data?.pages.flatMap((part) => part.items) || [])
    .filter((post) => (!kind || (post.kind || "TEXT") === kind) && (!skip || (post.kind || "TEXT") !== skip))
    .slice(0, limit)
  const detail = usePostDetail()
  const opened = detail.openId ? items.find((post) => post.id === detail.openId) : undefined
  if (limit && !posts.isPending && !items.length) return null
  return (
    <div className="cp-feed">
      {composer && !limit && (role === "OWNER" || role === "EDITOR") && (
        <PostComposer page={{ id: pageId, name: pageName }} />
      )}
      {posts.isPending ? (
        <div className="hub-skeleton-rows" role="status" aria-label={text("Đang tải bài viết", "Loading posts")} />
      ) : posts.isLoadingError ? (
        <div className="hub-state" role="alert">
          <h3>{posts.error.message}</h3>
          <button className="cp-button" onClick={() => void posts.refetch()}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : !items.length ? (
        <div className="hub-state">
          <h3>
            {kind === "VIDEO" ? text("Chưa có video", "No videos yet") : text("Chưa có bài viết", "No posts yet")}
          </h3>
          <p>
            {text(
              "Thông tin hồ sơ vẫn được cập nhật ở các mục khác của trang.",
              "Profile information is still kept up to date in the other sections of the page.",
            )}
          </p>
        </div>
      ) : (
        <div className="ps-list">
          {items.map((post) =>
            post.pinned ? (
              <PinnedPost
                key={post.id}
                post={post}
                role={role}
                page={page}
                opens={detail.open && (() => detail.open!(post.id))}
                besides={about}
              />
            ) : (
              <PostCard
                key={post.id}
                post={post}
                role={role}
                page={page}
                onPage
                opens={detail.open && (() => detail.open!(post.id))}
                besides={about}
              />
            ),
          )}
          {opened && <PostCard post={opened} role={role} page={page} onPage detail={detail.back} besides={about} />}
        </div>
      )}
      {!limit && (
        <InfiniteScroll
          query={posts}
          placeholder={<MoreRows count={2} height={220} />}
          label={text("Đang tải thêm bài viết", "Loading more posts")}
          retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
        />
      )}
    </div>
  )
}
