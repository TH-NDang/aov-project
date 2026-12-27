import { Navigate, useSearchParams } from "react-router"
import { readPostSubject } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PageBar } from "../../../components/page-bar"
import { StreamHead } from "../../../components/stream-head"
import { homeMeta } from "../../../lib/seo/page-meta"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { exploreTarget, CHANNELS_PATH } from "../../../lib/people-lists"
import { useCommunitySession } from "../../../lib/stream-auth"
import { AboutHead } from "../components/about-head"
import { ActivePages } from "../components/active-pages"
import { FeedList } from "../components/feed-list"
import { FeedLane } from "../components/feed-rows"
import { FollowSuggestions } from "../components/follow-suggestions"
import { LiveRow, useLiveRow } from "../components/live-row"
import { OfficialRow, useOfficialRow } from "../components/official-row"
import { PostComposer } from "../components/post-composer"
import { RegionClocks } from "../components/region-clocks"
import "../components/community.css"
import "./community-home.css"

/** Where the tabs the feed once had lead now: most of what they held is in the one feed. */
const OLD_TABS: Record<string, string> = {
  pages: CHANNELS_PATH,
  results: "/competitions?tab=schedule&scope=results",
}

/**
 * The feed, without tabs: the channels that posted lately as round pictures, what is broadcast now and the newest of
 * the official channels as rows that slide, under them what people and the official pages publish, and beside that a
 * column for the time in the main regions, Shorts and creators. With `?about=` (`kind:id`) it holds one subject, with
 * the way back to all of it.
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
          <RegionClocks />
          <FeedLane />
          {signedIn && <FollowSuggestions />}
        </>
      }
    >
      <StreamHead {...homeMeta(text)} />
      <div className="cp-container">
        <div className="fh">
          {about ? (
            <>
              <AboutHead about={about} onClear={() => setParams({})} />
              <FeedList key={about} about={about} />
            </>
          ) : (
            <WholeFeed />
          )}
        </div>
      </div>
    </StreamShell>
  )
}

/** The feed about everything. */
function WholeFeed() {
  const signedIn = useCommunitySession().status === "authenticated"
  const live = useLiveRow()
  const above = live.reading ? undefined : new Set(live.ended.map(({ id }) => id))
  const official = useOfficialRow(above)
  const shown = official.reading
    ? undefined
    : new Set([...(above ?? []), ...(official.videos ?? []).map(({ id }) => id)])
  return (
    <>
      <RegionClocks strip />
      <ActivePages />
      <LiveRow live={live.live} ended={live.ended} />
      <OfficialRow region={official.region} videos={official.reading ? undefined : (official.videos ?? [])} />
      {signedIn && <PostComposer />}
      <FeedList shown={shown} />
    </>
  )
}
