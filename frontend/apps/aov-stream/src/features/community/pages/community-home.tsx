import { useMemo } from "react"
import { Link, Navigate, useNavigate, useSearchParams } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { readPostSubject, type CommunityProfile, type PostKind } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { MoreRows } from "../../../components/more-rows"
import { StreamShell } from "../../../components/stream-shell"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { CommunityAside } from "../components/community-aside"
import { useCommunitySession } from "../../../lib/stream-auth"
import { CREATORS_PATH, exploreTarget } from "../../../lib/people-lists"
import { PAGE_SCOPES, pageListQuery } from "../../../lib/search-queries"
import { regionKey } from "../../../components/community-ui"
import { CreatorShelf, newestVideos, useChannelPlayer, useCreators } from "../components/creator-shelf"
import { useChosenChipInView } from "../../../lib/use-chosen-chip"
import { ProfileCard } from "../components/profile-card"
import { PostCard } from "../components/community-post"
import { AboutHead } from "../components/about-head"
import { usePostDetail } from "../components/post-detail"
import { FeedNow } from "../components/feed-now"
import { FeedPages } from "../components/feed-pages"
import { HomeCompetitions } from "../components/home-matches"
import { useFollowedIds } from "../../../lib/community-queries"
import { StreamHead } from "../../../components/stream-head"
import { useScrollTuck } from "@aov/ui/hooks/use-scroll-tuck"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import "../components/community.css"

type Tab = "latest" | "following" | "video" | "news" | "pages"

const filters: { value: Tab; label: string; english: string; icon: "feed" | "heart" | "play" | "news" | "users" }[] = [
  { value: "latest", label: "Tất cả", english: "All", icon: "feed" },
  { value: "following", label: "Đang theo dõi", english: "Following", icon: "heart" },
  { value: "video", label: "Video", english: "Videos", icon: "play" },
  { value: "news", label: "Tin tức", english: "News", icon: "news" },
  { value: "pages", label: "Trang", english: "Pages", icon: "users" },
]
const tabKinds: Partial<Record<Tab, PostKind>> = { video: "VIDEO", news: "NEWS" }

export function CommunityHome() {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const [params, setParams] = useSearchParams()
  const pills = useChosenChipInView(params.get("tab") ?? "latest")
  // On a phone the feed's kinds stay at the top of the screen: scrolling on tucks them away, any scroll back shows them.
  const tucked = useScrollTuck(usePageLayout() === "compact")
  // The page directory once lived here; old links keep their search and kind (explore-redirect.ts).
  if (params.has("q") || params.has("kind") || params.get("tab") === "directory") {
    const { to, search } = exploreTarget(params)
    return <Navigate to={to} state={search ? { search } : undefined} replace />
  }
  const requested = params.get("tab")
  if (requested === "results") return <Navigate to="/competitions?tab=schedule&scope=results" replace />
  const tab: Tab =
    requested === "following"
      ? session.status === "authenticated"
        ? "following"
        : "latest"
      : filters.find((filter) => filter.value === requested)?.value || "latest"
  const open = (next: Tab) => setParams(next === "latest" ? {} : { tab: next })
  // "More posts about" leads here: the whole feed narrowed to one subject, with the way back to all of it.
  const subject = readPostSubject(params.get("about") ?? "")
  const about = subject ? `${subject.kind}:${subject.id}` : undefined
  return (
    <StreamShell
      lead={<h1 className="sr-only">{text("Bảng tin cộng đồng", "Community feed")}</h1>}
      aside={
        <>
          <HomeCompetitions />
          <CommunityAside />
        </>
      }
    >
      <StreamHead
        title={text(`${STREAM_SITE_NAME} — Giải đấu Liên Quân Mobile`, `${STREAM_SITE_NAME} — Arena of Valor esports`)}
        description={text(
          "Lịch thi đấu, kết quả, bảng xếp hạng, đội tuyển và tuyển thủ các giải đấu Liên Quân Mobile.",
          "Schedule, results, standings, teams and players of Arena of Valor tournaments.",
        )}
      />
      <div className="cp-container">
        <section className="cp-home-feed">
          <div className="cp-feed-header" data-tucked={tucked || undefined}>
            {about ? (
              <AboutHead about={about} onClear={() => setParams({})} />
            ) : (
              <div
                ref={pills}
                className="hub-pills"
                data-padded=""
                role="group"
                aria-label={text("Lọc bảng tin", "Filter the feed")}
              >
                {/* Following needs a reader to follow pages, so a reader who is not signed in does not see it. */}
                {filters
                  .filter((filter) => filter.value !== "following" || session.status === "authenticated")
                  .map((filter) => (
                    <button
                      key={filter.value}
                      type="button"
                      aria-pressed={tab === filter.value}
                      onClick={() => open(filter.value)}
                    >
                      <StreamIcon name={filter.icon} size={15} />
                      {text(filter.label, filter.english)}
                    </button>
                  ))}
              </div>
            )}
          </div>
          <div className="cp-feed-body">
            {tab === "latest" && !about && <FeedNow />}
            {about ? (
              <CrossFeed key={about} following={false} about={about} />
            ) : tab === "pages" ? (
              <FeedPages />
            ) : (
              <CrossFeed key={tab} following={tab === "following"} kind={tabKinds[tab]} />
            )}
          </div>
        </section>
      </div>
    </StreamShell>
  )
}

function CrossFeed({ following, kind, about }: { following: boolean; kind?: PostKind; about?: string }) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const session = useCommunitySession()
  const followedIds = useFollowedIds()
  const signedIn = session.status === "authenticated"
  const feed = useInfiniteQuery({
    queryKey: communityKeys.feed(following, kind, signedIn ? session.revision : 0, about),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      (signedIn ? communityApi.feed : communityApi.posts)({
        ...(signedIn ? { following: String(following) } : {}),
        ...(kind ? { kind } : {}),
        ...(about ? { about } : {}),
        page: String(pageParam),
        size: "10",
      }),
    getNextPageParam: nextPageOf,
  })
  const items = feed.data?.pages.flatMap((page) => page.items) || []
  const detail = usePostDetail()
  const opened = detail.openId ? items.find(({ post }) => post.id === detail.openId) : undefined
  if (feed.isPending)
    return (
      <div className="ps-list" role="status" aria-label={text("Đang tải bảng tin", "Loading the feed")}>
        <div className="hub-skeleton ps-skeleton" />
        <div className="hub-skeleton ps-skeleton" />
      </div>
    )
  if (feed.isLoadingError)
    return (
      <div className="hub-state" role="alert">
        <h3>{text("Chưa tải được bảng tin", "The feed could not be loaded")}</h3>
        <p>{feed.error.message}</p>
        <button className="cp-button" onClick={() => void feed.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  if (!items.length)
    return about ? (
      <div className="hub-state">
        <h3>{text("Chưa có bài viết nào về mục này", "No posts about this yet")}</h3>
        <p>
          {text(
            "Bài viết gắn với mục này sẽ xuất hiện tại đây ngay khi được đăng.",
            "Posts tagged with it will appear here as soon as they are posted.",
          )}
        </p>
      </div>
    ) : following ? (
      <div className="hub-state">
        <h3>{text("Chưa có bài mới từ trang bạn theo dõi", "No new posts from the pages you follow yet")}</h3>
        <p>
          {text(
            "Theo dõi tổ chức, đội tuyển hoặc tuyển thủ để thấy bài viết của họ tại đây.",
            "Follow organizations, teams or players to see their posts here.",
          )}
        </p>
        <button className="cp-button cp-primary" onClick={() => navigate("/?tab=pages")}>
          {text("Tìm trang để theo dõi", "Find pages to follow")}
        </button>
      </div>
    ) : kind ? (
      <div className="hub-state">
        <h3>{kind === "VIDEO" ? text("Chưa có video", "No videos yet") : text("Chưa có tin tức", "No news yet")}</h3>
        <p>
          {text(
            `Bài ${kind === "VIDEO" ? "video" : "tin tức"} của các trang sẽ xuất hiện tại đây ngay khi được đăng.`,
            `${kind === "VIDEO" ? "Video" : "News"} posts from pages will appear here as soon as they are posted.`,
          )}
        </p>
      </div>
    ) : (
      <FeaturedPages />
    )
  return (
    <div className="ps-list">
      {items.map(({ post, page }) => (
        <PostCard
          key={post.id}
          post={post}
          page={page}
          role=""
          following={followedIds}
          opens={detail.open && (() => detail.open!(post.id))}
          besides={about}
        />
      ))}
      {opened && (
        <PostCard
          post={opened.post}
          page={opened.page}
          role=""
          following={followedIds}
          detail={detail.back}
          besides={about}
        />
      )}
      <InfiniteScroll
        query={feed}
        placeholder={<MoreRows count={2} height={220} />}
        label={text("Đang tải thêm bài viết", "Loading more posts")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
      {!feed.hasNextPage && items.length > 10 && (
        <p className="stream-load-more">{text("Bạn đã xem hết bài viết.", "You have seen all the posts.")}</p>
      )}
    </div>
  )
}

/** Creators whose newest video an empty feed shows, one video each. */
const FEATURED_CREATORS = 8

/** Pages from the reader's own region first, the others after them in the order they came. */
function homeFirst(pages: CommunityProfile[], home: string | null) {
  return home
    ? [...pages].sort(
        (a, b) => Number(regionKey(b.content?.country) === home) - Number(regionKey(a.content?.country) === home),
      )
    : pages
}

/**
 * An empty feed still has something to watch and somewhere to go: the newest videos of a few creators, then the
 * official pages, ready to follow, those of the reader's region first.
 */
function FeaturedPages() {
  const { text, locale } = useStreamLocale()
  const following = useFollowedIds()
  const home = locale === "vi" ? "VN" : null
  const creatorPages = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[2]!, "", 100), staleTime: 5 * 60_000 })
  const organizationPages = useInfiniteQuery(pageListQuery(PAGE_SCOPES[0]!, ""))
  const picked = useMemo(
    () => homeFirst(creatorPages.data?.pages[0]?.items ?? [], home).slice(0, FEATURED_CREATORS),
    [creatorPages.data, home],
  )
  const { creators, answered } = useCreators(picked)
  const videos = newestVideos(creators, FEATURED_CREATORS, 1)
  const { play, player } = useChannelPlayer()
  const organizations = homeFirst(organizationPages.data?.pages.flatMap((page) => page.items) ?? [], home).slice(0, 6)
  return (
    <div className="cp-featured">
      <p className="cp-featured-note">
        {text(
          "Chưa có bài viết nào. Theo dõi trang để thấy bài mới ngay khi được đăng.",
          "No posts yet. Follow pages to see new posts as soon as they are posted.",
        )}
      </p>
      {(videos.length > 0 || (picked.length > 0 && !answered)) && (
        <section className="cp-featured-part" aria-labelledby="featured-videos">
          <div className="cp-featured-head">
            <h2 id="featured-videos">{text("Video mới của nhà sáng tạo", "New videos from creators")}</h2>
            <Link to={CREATORS_PATH}>
              {text("Nhà sáng tạo", "Creators")}
              <StreamIcon name="chevronRight" size={14} />
            </Link>
          </div>
          {videos.length ? (
            <CreatorShelf videos={videos} onPlay={play} />
          ) : (
            <div className="nc-shelf" role="status" aria-label={text("Đang đọc các kênh", "Reading the channels")}>
              {Array.from({ length: 3 }, (_, at) => (
                <span key={at} className="hub-skeleton cp-featured-ghost" />
              ))}
            </div>
          )}
        </section>
      )}
      <section className="cp-featured-part" aria-labelledby="featured-pages">
        <div className="cp-featured-head">
          <h2 id="featured-pages">{text("Trang chính thức", "Official pages")}</h2>
          <Link to="/?tab=pages">
            {text("Tất cả trang", "All pages")}
            <StreamIcon name="chevronRight" size={14} />
          </Link>
        </div>
        {organizationPages.isPending ? (
          <div className="cp-grid" role="status" aria-label={text("Đang tải trang nổi bật", "Loading featured pages")}>
            {Array.from({ length: 3 }, (_, index) => (
              <div className="hub-skeleton cp-card-skeleton" key={index} />
            ))}
          </div>
        ) : (
          organizations.length > 0 && (
            <div className="cp-grid">
              {organizations.map((profile) => (
                <ProfileCard key={profile.id} profile={profile} following={following} />
              ))}
            </div>
          )
        )}
      </section>
      {player}
    </div>
  )
}
