import type { ReactNode } from "react"
import {
  isIndividualProfile,
  type CommunityProfile,
  type CompetitionView,
  type PageRole,
} from "@aov/community-contracts"
import { usePageLayout, type PageLayout } from "@aov/ui/hooks/use-page-layout"
import { CompetitionCard } from "../../../components/competition-card"
import { FormerLogos } from "../../../components/former-logos"
import { PlayerBrief } from "../../../components/player-brief"
import { PlayerViews } from "../../../components/player-views"
import { PostSpotlight } from "../../../components/post-spotlight"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Teammates } from "../../../components/teammates"
import { competitionLineup, isRecentRoster } from "../../../lib/lineup-model"
import type { PlayerProfile } from "../../../lib/participant-model"
import { pageReferenceKey } from "../../../lib/reference-model"
import { useNow } from "../../../lib/use-now"
import type { CareerStint } from "../model/career-model"
import type { AchievementGroup } from "../model/profile-records-model"
import { CareerPreview } from "./profile-career"
import { LiveBlock, ProfileMatches } from "./profile-home"
import { HonoursPreview } from "./profile-honours"
import { OrganizationTeamsPreview, type OrganizationTeamsQuery } from "./profile-organization"
import { ProfileOwnPosts } from "./profile-own-posts"
import { TeamSquad } from "./team-squad"

/** The tabs of a page, in the order they stand. */
export type ProfileTab =
  "home" | "videos" | "shorts" | "replays" | "posts" | "history" | "competitions" | "teams" | "achievements"

/** Team cards an organization's overview shows, two to a row on a wide layout; more get a tab of their own. */
export const teamPreview = (layout: PageLayout) => (layout === "compact" ? 4 : 6)

/** What the page holds, read once by the page and shared by its head, its tabs and this overview. */
export type ProfileRecords = {
  /** The newest competitions of the page, the latest first. */
  views: CompetitionView[]
  achievements: AchievementGroup[]
  /** The published competitions its achievements were read from. */
  played: CompetitionView[]
  /** A player's seasons in the published competitions. */
  career: PlayerProfile | null
  /** The runs of an individual's career with each team. */
  stints: CareerStint[]
}

/**
 * What a reader comes to the page for, in the order they ask it: a broadcast that is on, the matches around now, a
 * player's numbers and who they play with, the posts about the page, the squad or the teams of a career, then what was
 * won. A channel's page leads with what it makes. The posts the page writes itself also have a tab of their own.
 */
export function ProfileOverview({
  profile,
  records,
  competitionsPending,
  competitionCount,
  crest,
  ownedTeams,
  channel,
  leads,
  posts,
  role,
  avatarUrl,
  tabs,
  open,
}: {
  profile: CommunityProfile
  records: ProfileRecords
  competitionsPending: boolean
  competitionCount: number | undefined
  /** The logo the titles are lit by: a team's own, or the one a player plays for. */
  crest: { logoUrl?: string | null; logoDarkUrl?: string | null }
  /** The teams an organization owns; an empty read for other pages. */
  ownedTeams: OrganizationTeamsQuery
  /** The newest videos of the page's YouTube channel, when it has one. */
  channel: ReactNode
  /** Whether what the page makes comes first; on any other page it follows the competitions and records. */
  leads: boolean
  /** How many posts the page's own people published; none until they speak on it. */
  posts: number
  role: PageRole | ""
  /** The page's picture where it has none of its own: its channel's. */
  avatarUrl: string | null | undefined
  /** The tabs the page has, for the links that open one. */
  tabs: ProfileTab[]
  open: (tab: ProfileTab) => void
}) {
  const now = useNow()
  const { views, achievements, played, career, stints } = records
  const content = profile.content!
  const about = pageReferenceKey(profile)
  const made = (
    <>
      {channel}
      {posts > 0 && (
        <ProfileOwnPosts profile={profile} posts={posts} role={role} avatarUrl={avatarUrl} more={() => open("posts")} />
      )}
    </>
  )
  const opens = (tab: ProfileTab) => (tabs.includes(tab) ? () => open(tab) : undefined)
  // A roster names today's teammates while it is the one of the team the player is with and not long over.
  const season = career?.seasons[0]
  const teamId = season?.teamId
  const playing =
    !!season && !!teamId && stints[0]?.team?.teamId === teamId && isRecentRoster(season.view, now) ? season.view : null
  const squad = profile.kind === "TEAM" && <TeamSquad profile={profile} views={views} />
  // A lineup that played together long ago is history: it follows what the team won.
  const registered =
    profile.entityId && !content.roster.length ? competitionLineup(views, profile.entityId)?.view : undefined
  const former = !!registered && !isRecentRoster(registered, now)
  return (
    <>
      {profile.live && <LiveBlock live={profile.live} name={content.name} />}
      {leads && made}
      <ProfileMatches profile={profile} views={views} pending={competitionsPending} more={() => open("competitions")} />
      {profile.kind === "PLAYER" && profile.entityId && (
        <PlayerBrief playerId={profile.entityId} more={() => open("competitions")} />
      )}
      {playing && teamId && <Teammates view={playing} teamId={teamId} playerId={profile.entityId!} />}
      {profile.kind === "PLAYER" && profile.entityId && <PlayerViews playerId={profile.entityId} />}
      <PostSpotlight about={about} name={content.shortName || content.name} />
      {!former && squad}
      {profile.kind === "ORGANIZATION" && (
        <OrganizationOverview views={views} count={competitionCount} teams={ownedTeams} open={open} />
      )}
      {isIndividualProfile(profile.kind) && <CareerPreview stints={stints} about={about} more={opens("history")} />}
      {profile.kind !== "ORGANIZATION" && (
        <HonoursPreview
          achievements={achievements}
          views={played}
          name={content.name}
          crest={crest}
          teams={profile.kind === "PLAYER"}
          more={opens("achievements")}
        />
      )}
      {former && squad}
      {!leads && made}
      {profile.kind === "TEAM" && profile.entityId && <FormerLogos teamId={profile.entityId} name={content.name} />}
    </>
  )
}

/** An organization's teams, then the newest of the tournaments it broadcast. */
function OrganizationOverview({
  views,
  count,
  teams,
  open,
}: {
  views: CompetitionView[]
  /** Every tournament it broadcast, of which `views` are the newest. */
  count: number | undefined
  teams: OrganizationTeamsQuery
  open: (tab: ProfileTab) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const layout = usePageLayout()
  // Competition cards take a row each on a compact layout, so fewer of them stand before the posts.
  const organized = views.slice(0, layout === "compact" ? 3 : 6)
  return (
    <>
      <OrganizationTeamsPreview query={teams} count={teamPreview(layout)} more={() => open("teams")} />
      {organized.length > 0 && (
        <section aria-labelledby="profile-organized">
          <div className="tn-heading">
            <h2 id="profile-organized">
              {text("Giải đã phát sóng", "Tournaments broadcast")}{" "}
              {!!count && <small>{count.toLocaleString(languageTag)}</small>}
            </h2>
            {(count ?? 0) > organized.length && (
              <button type="button" onClick={() => open("competitions")}>
                {text("Xem tất cả", "See all")}
                <StreamIcon name="arrow" size={15} />
              </button>
            )}
          </div>
          <div className="tn-card-grid">
            {organized.map((entry) => (
              <CompetitionCard key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
