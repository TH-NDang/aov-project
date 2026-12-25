import { Navigate, useSearchParams } from "react-router"
import { readPostSubject } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PageBar } from "../../../components/page-bar"
import { StreamHead } from "../../../components/stream-head"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { exploreTarget, CHANNELS_PATH } from "../../../lib/people-lists"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import { useCommunitySession } from "../../../lib/stream-auth"
import { AboutHead } from "../components/about-head"
import { ActivePages } from "../components/active-pages"
import { CommunityAside } from "../components/community-aside"
import { LiveRow } from "../components/community-live"
import { FeedList } from "../components/feed-list"
import { FeedLane } from "../components/feed-rows"
import { PostComposer } from "../components/post-composer"
import "../components/community.css"
import "./community-home.css"

/** Where the tabs the feed once had lead now: most of what they held is in the one feed. */
const OLD_TABS: Record<string, string> = {
  pages: CHANNELS_PATH,
  results: "/competitions?tab=schedule&scope=results",
}

/**
 * The feed, without tabs: the channels that posted lately as round pictures, under them what people and the official
 * pages publish, and beside that a column for Shorts and creators. With `?about=` (`kind:id`) it holds one subject, with the way back to all of it.
 */
export function CommunityHome() {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const signedIn = useCommunitySession().status === "authenticated"
  const [params, setParams] = useSearchParams()
  const tab = params.get("tab")
  // The page directory once lived here; old links keep their search and kind (people-lists.ts).
  if (params.has("q") || params.has("kind") || tab === "directory") {
    const { to, search } = exploreTarget(params)
    return <Navigate to={to} state={search ? { search } : undefined} replace />
  }
  if (tab) return <Navigate to={OLD_TABS[tab] ?? "/"} replace />
  const subject = readPostSubject(params.get("about") ?? "")
  const about = subject ? `${subject.kind}:${subject.id}` : undefined
  return (
    <StreamShell
      lead={!about && <h1 className="sr-only">{text("Bảng tin cộng đồng", "Community feed")}</h1>}
      bar={about && compact && <PageBar title={text("Bảng tin", "Feed")} />}
      asideWide
      aside={
        <>
          <FeedLane />
          <CommunityAside />
        </>
      }
    >
      <StreamHead
        title={text(`${STREAM_SITE_NAME} — Giải đấu Liên Quân Mobile`, `${STREAM_SITE_NAME} — Arena of Valor esports`)}
        description={text(
          "Bài viết và video mới về Liên Quân Mobile từ các kênh chính thức, nhà sáng tạo và cộng đồng.",
          "New posts and videos about Arena of Valor from the official channels, creators and the community.",
        )}
      />
      <div className="cp-container">
        <div className="fh">
          {about ? (
            <AboutHead about={about} onClear={() => setParams({})} />
          ) : (
            <>
              <ActivePages />
              <LiveRow />
              {signedIn && <PostComposer />}
            </>
          )}
          <FeedList key={about} about={about} />
        </div>
      </div>
    </StreamShell>
  )
}
