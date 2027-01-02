import { Suspense } from "react"
import { matchPath, Navigate, Route, Routes, useSearchParams, type Location } from "react-router"
import { CommunityHome } from "./features/community/pages/community-home"
import { CommunityLoginCallback } from "./components/community-session"
import { StreamShell } from "./components/stream-shell"
import { useStreamLocale } from "./components/stream-locale"
import { StreamNotFound } from "./components/stream-not-found"
import { Travel } from "./components/travel"
import { MusicDeck } from "./components/music-deck"
import { MUSIC_SHOWN } from "./lib/music-switch"
import { useTrail } from "./lib/use-way-up"
import { useWatchedAccount } from "./lib/watched-account"
import {
  CHANNELS_NAME,
  EXPLORE_NAME,
  exploreTarget,
  oldCreatorsTarget,
  oldPagesTarget,
  oldPeopleTarget,
  TEAMS_NAME,
  TEAMS_PATH,
  type OldAddress,
} from "./lib/people-lists"
import { VideoFrame } from "./components/video-frame"
import { OnDemandPage, pageFile, usePagesAhead, type PageFile } from "./components/page-files"
import { PageSkeleton, type PageShape } from "./components/page-skeleton"
import { PageBar } from "./components/page-bar"
import { StreamPageFiles } from "./components/stream-page-gone"
import "./features/community/components/community.css"
import "./features/tournaments/tournaments.css"
import "./features/tournaments/components/schedule.css"

/*
 * The feed is the page most readers open, so it ships with the app; every other page is loaded when it is first
 * opened, or just before: when a link to it is pointed at, touched or focused, and for the pages most opened from
 * the feed, once the browser has nothing else to do. The shared styles stay global for now.
 */
const pages = {
  game: pageFile(() => import("./features/tournaments/pages/game-page"), "GamePage"),
  profile: pageFile(() => import("./features/community/pages/community-profile"), "CommunityProfilePage"),
  post: pageFile(() => import("./features/community/pages/community-post-page"), "CommunityPostPage"),
  collection: pageFile(() => import("./features/community/pages/collection-page"), "CollectionPage"),
  member: pageFile(() => import("./features/community/pages/community-member"), "CommunityMemberPage"),
  account: pageFile(() => import("./features/community/pages/community-account"), "CommunityAccount"),
  manager: pageFile(() => import("./features/community/pages/community-account"), "CommunityPageManager"),
  invitation: pageFile(() => import("./features/community/pages/community-account"), "CommunityInvitation"),
  competition: pageFile(() => import("./features/tournaments/pages/competition-page"), "PublicCompetitionPage"),
  directory: pageFile(() => import("./features/tournaments/pages/competition-directory-page"), "CompetitionDirectory"),
  match: pageFile(() => import("./features/tournaments/pages/match-page"), "MatchPage"),
  team: pageFile(() => import("./features/tournaments/pages/team-page"), "TeamPage"),
  player: pageFile(() => import("./features/tournaments/pages/player-page"), "PlayerPage"),
  person: pageFile(() => import("./features/tournaments/pages/person-page"), "PersonPage"),
  teams: pageFile(() => import("./features/tournaments/pages/teams-page"), "TeamsPage"),
  video: pageFile(() => import("./features/community/pages/video-page"), "VideoPage"),
  shorts: pageFile(() => import("./features/community/pages/shorts-page"), "ShortsPage"),
  live: pageFile(() => import("./features/community/pages/live-page"), "LivePage"),
  official: pageFile(() => import("./features/community/pages/official-page"), "OfficialPage"),
  channels: pageFile(() => import("./features/community/pages/channels-page"), "ChannelsPage"),
  credits: pageFile(() => import("./features/tournaments/pages/credits-page"), "CreditsPage"),
}

/** The page of each address, in the order they are matched. */
const PAGE_ROUTES: readonly (readonly [string, PageFile])[] = [
  ["/competitions", pages.directory],
  ["/competitions/:id", pages.competition],
  ["/competitions/:id/matches/:matchKey", pages.match],
  ["/matches/:seriesId", pages.match],
  ["/channels", pages.channels],
  ["/teams", pages.teams],
  ["/teams/:id", pages.team],
  ["/players/:id", pages.player],
  ["/people/:id", pages.person],
  ["/credits", pages.credits],
  ["/games/:id", pages.game],
  ["/videos/:id", pages.video],
  ["/shorts/:id", pages.shorts],
  ["/live", pages.live],
  ["/official", pages.official],
  ["/pages/:code", pages.profile],
  ["/members/:id", pages.member],
  ["/collections/:id", pages.collection],
  ["/posts/:id", pages.post],
  ["/account", pages.account],
  ["/manage/:id", pages.manager],
  ["/invitations", pages.invitation],
]

/** The pages most opened from the feed and from each other: videos, tournaments, matches and profiles. */
const WARM = [
  pages.video,
  pages.shorts,
  pages.live,
  pages.official,
  pages.directory,
  pages.competition,
  pages.match,
  pages.profile,
  pages.team,
  pages.teams,
]

/**
 * The skeleton of each kind of page, and the bar a phone shows over the ones that stand on their own, with the page
 * its Back opens when there is none before.
 */
const SHAPES: readonly (readonly [string, PageShape, (readonly [string, string])?, string?])[] = [
  ["/competitions/:id", "competition"],
  ["/competitions/:id/matches/:matchKey", "match"],
  ["/matches/:seriesId", "match"],
  ["/teams", "page", TEAMS_NAME, "/competitions"],
  ["/teams/:id", "profile", ["Đội tuyển", "Team"], TEAMS_PATH],
  ["/players/:id", "profile", ["Tuyển thủ", "Player"], TEAMS_PATH],
  ["/people/:id", "profile", ["Nhân sự", "Staff"], TEAMS_PATH],
  ["/pages/:code", "profile", ["Trang", "Page"]],
  ["/pages", "page", ["Trang", "Pages"]],
  ["/videos/:id", "page", EXPLORE_NAME],
  ["/collections/:id", "page", ["Bộ sưu tập", "Collection"]],
  ["/channels", "page", CHANNELS_NAME],
  ["/live", "page", ["Đang trực tiếp", "Live now"]],
  ["/official", "page", ["Kênh chính thức", "Official channels"]],
]

export default function App() {
  // Each page is written down under its entry of the history, so a link up to it goes back to it (place-trail.tsx).
  useTrail()
  useWatchedAccount()
  usePagesAhead(PAGE_ROUTES, WARM)
  return (
    <>
      <Travel>{(location) => <Pages location={location} />}</Travel>
      <VideoFrame />
      {MUSIC_SHOWN && <MusicDeck />}
    </>
  )
}

/** What a page shows while its code is loaded for the first time: the skeleton its own data loads under. */
function PageLoading({ pathname }: { pathname: string }) {
  const { text } = useStreamLocale()
  const [, shape = "page", bar, up] = SHAPES.find(([path]) => matchPath(path, pathname)) ?? []
  return (
    <StreamShell bar={bar && <PageBar title={text(...bar)} up={up} />}>
      <div className="cp-container">
        <PageSkeleton shape={shape} />
      </div>
    </StreamShell>
  )
}

function Pages({ location }: { location: Location }) {
  return (
    <StreamPageFiles place={location.pathname} waiting={<PageLoading pathname={location.pathname} />}>
      <Suspense fallback={<PageLoading pathname={location.pathname} />}>
        <PageRoutes location={location} />
      </Suspense>
    </StreamPageFiles>
  )
}

function PageRoutes({ location }: { location: Location }) {
  return (
    <Routes location={location}>
      <Route path="/" element={<CommunityHome />} />
      {PAGE_ROUTES.map(([path, file]) => (
        <Route key={path} path={path} element={<OnDemandPage file={file} />} />
      ))}
      <Route path="/games" element={<GamesRedirect />} />
      <Route path="/explore" element={<OldAddressRedirect target={exploreTarget} />} />
      <Route path="/creators" element={<OldAddressRedirect target={oldCreatorsTarget} />} />
      <Route path="/pages" element={<OldAddressRedirect target={oldPagesTarget} />} />
      <Route path="/players" element={<OldAddressRedirect target={oldPeopleTarget} />} />
      <Route path="/people" element={<OldAddressRedirect target={oldPeopleTarget} />} />
      <Route path="/auth/callback" element={<CommunityLoginCallback />} />
      <Route path="*" element={<StreamNotFound />} />
    </Routes>
  )
}

/** Games are read in their match, and counted on the statistics of their competition. */
function GamesRedirect() {
  const [params] = useSearchParams()
  const series = params.get("series")
  const competition = params.get("tournament")
  const to = series
    ? `/matches/${encodeURIComponent(series)}`
    : competition
      ? `/competitions/${encodeURIComponent(competition)}?tab=stats`
      : "/competitions"
  return <Navigate to={to} replace />
}

/** Lists that are gone: what an address of one looked for opens in the bar's search, over the list that took its place. */
function OldAddressRedirect({ target }: { target: (params: URLSearchParams) => OldAddress }) {
  const [params] = useSearchParams()
  const { to, search } = target(params)
  return <Navigate to={to} state={search ? { search } : undefined} replace />
}
