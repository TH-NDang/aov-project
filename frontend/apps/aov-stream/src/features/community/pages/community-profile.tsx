import { useEffect, useRef } from "react"
import { Link, useParams, useSearchParams } from "react-router"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useArrived } from "@aov/ui/hooks/use-arrived"
import {
  isIndividualProfile,
  personRoleLabels,
  profileKindLabels,
  type CommunityProfile,
  type YouTubeUploadForm,
} from "@aov/community-contracts"
import { readStanding } from "@aov/community-contracts/achievements"
import { usePageLayout, type PageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamShell } from "../../../components/stream-shell"
import { FollowPlus } from "../../../components/follow-plus"
import { PageBar } from "../../../components/page-bar"
import { DivisionMark } from "../../../components/division-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { streamText, useStreamLocale } from "../../../components/stream-locale"
import { Jersey } from "../../../components/jersey"
import type { HeadFigure } from "../../../components/page-head"
import { ReferenceText } from "../../../components/reference-text"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { TEAM_DIVISIONS } from "../../../lib/divisions"
import { eventCount } from "../../../lib/event-families"
import { playerProfile, teamProfile, type PlayerProfile } from "../../../lib/participant-model"
import { playerPageName } from "../../../lib/player-names"
import { referenceNamesQuery } from "../../../lib/reference-api"
import { pageReferenceKey } from "../../../lib/reference-model"
import { profileMeta } from "../../../lib/seo/page-meta"
import { useCommunitySession } from "../../../lib/stream-auth"
import { teamCompetitionsQuery } from "../../../lib/tournament-api"
import { useNow } from "../../../lib/use-now"
import { useOpenedPage } from "../../../lib/use-seen-page"
import { pageByAddressQuery, useFollowPage } from "../../../lib/community-queries"
import { useSignedInAction } from "../../../components/community-signin"
import {
  competitionsFeedQuery,
  personRoleEnglish,
  profileCompetitionFilter,
  profileKindEnglish,
  regionKey,
  regionName,
} from "../../../components/community-ui"
import { CareerTeamLink, useCareerTeam } from "../components/career-path"
import { ChannelOverview, ChannelUploads } from "../components/channel-overview"
import { CircuitProfile } from "../components/circuit-profile"
import { CareerTab } from "../components/profile-career"
import { ProfileHead } from "../components/profile-head"
import { LiveControl } from "../components/profile-home"
import { HonoursTab } from "../components/profile-honours"
import { ProfileOptions } from "../components/profile-options"
import { ProfileOverview, teamPreview, type ProfileTab } from "../components/profile-overview"
import { ProfilePosts } from "../components/profile-posts"
import { HistoryRows } from "../components/profile-records"
import { ProfileSocials } from "../components/profile-socials"
import { ProfileTeams } from "../components/profile-teams"
import { useChannelPage, type ChannelPage } from "../components/use-channel-page"
import { careerStints, currentTeam } from "../model/career-model"
import {
  achievementGroups,
  competitionLinks,
  distinctHistory,
  isTitle,
  withPublishedPlaces,
  type AchievementGroup,
  type CompetitionLinks,
} from "../model/profile-records-model"
import { OrganizationTeams, organizationTeamsQuery, TeamOrganization } from "../components/profile-organization"
import { CompetitionList, ProfileCompetitionSummary } from "../../../components/public-competitions"
import { StreamHead } from "../../../components/stream-head"
import { PageSkeleton } from "../../../components/page-skeleton"
import "../components/community.css"
import "../components/community-profile.css"
import { officialOf } from "../../../lib/official"
import { CHANNELS_PATH, pageRoleOf, profileListPath } from "../../../lib/people-lists"
import { ProfileChannel, useProfileChannel, withChannelPictures } from "../components/profile-channel"
import { MissingChannel, useSilence } from "../components/channel-rest"
import { restOf } from "../model/channel-activity"
import { compactCount } from "../model/channel-model"

export function CommunityProfilePage() {
  const { text } = useStreamLocale()
  const { code = "" } = useParams()
  const profile = useQuery({ ...pageByAddressQuery(code), select: playerPageName })
  const arrived = useArrived(profile.isPending)
  useOpenedPage(profile.data?.id)
  // On a phone the page stands on its own: back, what kind of page it is, and its menu.
  const bar = (
    <PageBar
      title={profile.data ? barTitle(profile.data, text) : text("Trang", "Page")}
      name={profile.data?.content?.name}
      up={profile.data && profileListPath(profile.data)}
      menu={profile.data && <ProfileBarMenu profile={profile.data} />}
    />
  )
  return (
    <StreamShell bar={bar} listedAt={profile.data && profileListPath(profile.data)}>
      {profile.isPending ? (
        <div className="cp-container">
          <PageSkeleton shape="profile" />
        </div>
      ) : profile.isError ? (
        <div className="cp-container">
          <div className="hub-state">
            <h1>{text("Chưa mở được hồ sơ", "Profile could not be opened")}</h1>
            <p role="alert">{profile.error.message}</p>
            <Link className="cp-button" to={CHANNELS_PATH}>
              {text("Xem các trang", "See the pages")}
            </Link>
          </div>
        </div>
      ) : (
        // What replaces the skeleton fades in rather than jumping into place.
        <div data-arrived={arrived || undefined}>
          {profile.data.kind === "CIRCUIT" ? (
            <CircuitProfile key={profile.data.id} profile={profile.data} />
          ) : (
            <Profile key={profile.data.id} profile={profile.data} />
          )}
        </div>
      )}
    </StreamShell>
  )
}

/** The page's ⋯ in the bar of a phone, knowing the reader's role on the page when they are signed in. */
function ProfileBarMenu({ profile }: { profile: CommunityProfile }) {
  const session = useCommunitySession()
  const authenticated = session.status === "authenticated"
  const viewer = useQuery({
    queryKey: communityKeys.viewer(session.revision, profile.id),
    queryFn: () => communityApi.viewer(profile.id),
    enabled: authenticated && profile.kind !== "CIRCUIT",
  })
  return <ProfileOptions profile={profile} role={authenticated ? viewer.data?.role || undefined : undefined} bare />
}

/**
 * What the phone's bar calls the page: its kind, "Creator" for a person known for their channel, or "Channel" for an
 * official one.
 */
function barTitle(profile: CommunityProfile, text: (vi: string, en: string) => string) {
  if (officialOf(profile) === "CHANNEL") return text("Kênh", "Channel")
  return pageRoleOf(profile) === "CREATOR"
    ? text("Nhà sáng tạo", "Creator")
    : text(profileKindLabels[profile.kind], profileKindEnglish[profile.kind])
}

/** Rows of a record the overview shows in full; a longer record gets a tab of its own. */
const PREVIEW = 3

/**
 * The overview first, then the posts when the page has any, then only the sections that hold more than the overview
 * already shows. The introduction is in the head and the sources behind ⋯, so there is no About tab. The names follow
 * the reader's language, so call it while rendering.
 */
function profileTabs(
  profile: CommunityProfile,
  layout: PageLayout,
  records: {
    /** The channel the page is there for, whose lists have a tab each. */
    channel: ChannelPage | null
    posts: boolean
    history: number
    achievements: AchievementGroup[]
    competitions: number | undefined
    teams: number | undefined
  },
): [ProfileTab, string][] {
  const individual = isIndividualProfile(profile.kind)
  const tabs: [ProfileTab, string][] = [["home", streamText("Tổng quan", "Overview")]]
  // A list on its way keeps its place in the row: a channel nearly always has videos and Shorts, an official one all three.
  const has = (form: YouTubeUploadForm, expected = true) => {
    const list = records.channel?.lists[form]
    return !!list && (list.reading ? expected : list.items.length > 0)
  }
  if (has("VIDEO")) tabs.push(["videos", "Video"])
  if (has("SHORT")) tabs.push(["shorts", "Shorts"])
  if (has("LIVE", profile.kind === "ORGANIZATION")) tabs.push(["replays", streamText("Xem lại", "Replays")])
  if (records.posts) tabs.push(["posts", streamText("Bài viết", "Posts")])
  if (individual && records.history > PREVIEW) tabs.push(["history", streamText("Sự nghiệp", "Career")])
  // Shown while the count is still loading, so the row does not shift for the many pages that have competitions.
  if (profileCompetitionFilter(profile) && records.competitions !== 0)
    tabs.push([
      "competitions",
      profile.kind === "ORGANIZATION" ? streamText("Giải đấu", "Tournaments") : streamText("Thi đấu", "Competitions"),
    ])
  if (profile.kind === "ORGANIZATION" && (records.teams ?? 0) > teamPreview(layout))
    tabs.push(["teams", streamText("Đội tuyển", "Teams")])
  const { achievements } = records
  const awarded = achievements.some((group) => group.awards.length > 0)
  if (profile.kind !== "ORGANIZATION" && (achievements.length > PREVIEW || awarded))
    tabs.push(["achievements", streamText("Thành tích", "Achievements")])
  if (!individual && records.history > 0) tabs.push(["history", streamText("Lịch sử", "History")])
  return tabs
}

/**
 * The achievements of a page: what its record holds, with the places its team took in the competitions published
 * here, which come along. The places come from every
 * competition a team or a player took part in.
 */
function useAchievements(profile: CommunityProfile, links: CompetitionLinks, career: PlayerProfile | null) {
  const { text } = useStreamLocale()
  const teamId = profile.kind === "TEAM" ? profile.entityId : null
  const played = useQuery({ ...teamCompetitionsQuery(teamId ?? ""), enabled: !!teamId })
  const team = teamId ? teamProfile(played.data ?? [], teamId) : null
  const places = (teamId ? team?.seasons : career?.seasons) ?? []
  const word = (place: string) => {
    const standing = readStanding(place)
    if (standing?.place === 1 && !standing.placeTo) return text("Vô địch", "Champion")
    if (standing?.place === 2 && !standing.placeTo) return text("Á quân", "Runner-up")
    return text(`Hạng ${place}`, `Place ${place}`)
  }
  return {
    achievements: withPublishedPlaces(achievementGroups(profile.content!.achievements, links), places, word),
    played: places.map(({ view }) => view),
    division: team?.team.division,
  }
}

function Profile({ profile }: { profile: CommunityProfile }) {
  const { text, languageTag } = useStreamLocale()
  const layout = usePageLayout()
  const compact = layout === "compact"
  const session = useCommunitySession()
  const signedIn = useSignedInAction()
  const [params, setParams] = useSearchParams()
  const content = profile.content!
  const authenticated = session.status === "authenticated"
  const viewer = useQuery({
    queryKey: communityKeys.viewer(session.revision, profile.id),
    queryFn: () => communityApi.viewer(profile.id),
    enabled: authenticated,
  })
  const follow = useFollowPage()
  const following = authenticated && !!viewer.data?.following
  // The newest competitions of the page serve its head, its overview and the links of its records.
  const filter = profileCompetitionFilter(profile)
  const competitions = useInfiniteQuery({ ...competitionsFeedQuery(filter || {}), enabled: !!filter })
  const views = competitions.data?.pages.flatMap((page) => page.items) ?? []
  const listed = competitions.data?.pages[0]?.totalElements
  // A player's teams, places and titles count every competition, so the rest of a long career follows the first part.
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = competitions
  const unread = profile.kind === "PLAYER" && hasNextPage && !isFetching && !isFetchNextPageError
  useEffect(() => {
    if (unread) void fetchNextPage()
  }, [unread, fetchNextPage])
  // A team or a player counts the events played: a wildcard or a show match counts with its main event.
  const competitionCount =
    listed !== undefined && (profile.kind === "TEAM" || profile.kind === "PLAYER") ? eventCount(listed, views) : listed
  const published = useQuery(referenceNamesQuery).data?.items
  const links = competitionLinks(views, published)
  const player = profile.kind === "PLAYER"
  const career = player && profile.entityId ? playerProfile(views, profile.entityId) : null
  const { achievements, played, division } = useAchievements(profile, links, career)
  const history = distinctHistory(content.history)
  const individual = isIndividualProfile(profile.kind)
  const organization = profile.kind === "ORGANIZATION"
  const stints = individual
    ? careerStints({
        history,
        teamsByPage: profile.historyTeams,
        seasons: career?.seasons,
        links,
        groups: achievements,
        player,
      })
    : []
  // A player's head keeps the colours they last played in; a coach or a caster wears only a team they are with now.
  const now = useNow()
  const team = useCareerTeam(player ? (stints.find((stint) => stint.team)?.team ?? null) : currentTeam(stints, now))
  const ownedTeams = useInfiniteQuery({ ...organizationTeamsQuery(profile.id), enabled: organization })
  const teamCount = ownedTeams.data?.pages[0]?.totalElements
  const posts = useQuery({
    queryKey: communityKeys.pagePostCount(profile.id),
    queryFn: () => communityApi.pagePostCount(profile.id),
  })
  const youtube = useProfileChannel(profile)
  const showsChannel = profile.kind === "PLAYER" || !!content.personRoles?.includes("CREATOR")
  const channel = useChannelPage(profile, youtube)
  const writer = ["OWNER", "EDITOR"].includes(viewer.data?.role || "")
  // Posts get a tab once the page's own people speak on it: a claimed page with posts, or its writers before the first.
  const speaks = (profile.represented && !!posts.data?.totalElements) || writer

  const tabs = profileTabs(profile, layout, {
    channel,
    posts: speaks,
    // The seasons published here count too: a player's career may be told by them alone.
    history: individual ? stints.reduce((sum, stint) => sum + stint.steps.length, 0) : history.length,
    achievements,
    competitions: competitionCount,
    teams: teamCount,
  })
  const requested = params.get("tab")
  const tab = tabs.find(([key]) => key === requested)?.[0] ?? "home"
  const setTab = (next: ProfileTab) =>
    setParams((current) => {
      const updated = new URLSearchParams(current)
      if (next === "home") updated.delete("tab")
      else updated.set("tab", next)
      return updated
    })
  // A link of the overview opens another tab and goes away with the overview; keyboard focus moves to that tab.
  const tabButtons = useRef(new Map<ProfileTab, HTMLButtonElement>())
  const focusTab = useRef<ProfileTab | null>(null)
  useEffect(() => {
    if (focusTab.current !== tab) return
    focusTab.current = null
    tabButtons.current.get(tab)?.focus()
  }, [tab])
  const openTab = (next: ProfileTab) => {
    focusTab.current = next
    setTab(next)
  }

  const region = regionName(content.country, languageTag)
  const kind =
    (profile.kind === "PERSON" &&
      content.personRoles?.map((role) => text(personRoleLabels[role], personRoleEnglish[role])).join(", ")) ||
    text(profileKindLabels[profile.kind], profileKindEnglish[profile.kind])
  const titleCount = achievements.filter(isTitle).length
  const figure = (count: number | undefined, label: string, title?: boolean): HeadFigure[] =>
    count ? [{ value: count.toLocaleString(languageTag), label, title }] : []
  const subscribers: HeadFigure[] = youtube.channel?.subscriberCount
    ? [
        {
          value: compactCount(youtube.channel.subscriberCount, languageTag),
          label: channel ? text("người đăng ký", "subscribers") : text("người đăng ký YouTube", "YouTube subscribers"),
        },
      ]
    : []
  const rest = restOf(youtube.channel, now)
  const silent = useSilence()
  // Right after the subscribers: many follow a channel that puts nothing out any more.
  if (rest?.since && rest.state !== "elsewhere")
    subscribers.push({ value: silent(rest.since), label: text("chưa đăng video", "without a new video") })
  const figures = [
    // A channel is known by how many follow it there and how much it put out.
    ...(channel ? [...subscribers, ...figure(youtube.channel?.videoCount ?? undefined, text("video", "videos"))] : []),
    ...figure(titleCount, text("lần vô địch", titleCount === 1 ? "title" : "titles"), true),
    ...figure(
      competitionCount,
      organization
        ? text("giải đấu", competitionCount === 1 ? "tournament" : "tournaments")
        : text("giải đã tham gia", competitionCount === 1 ? "tournament played" : "tournaments played"),
    ),
    ...(organization ? figure(teamCount, text("đội tuyển", teamCount === 1 ? "team" : "teams")) : []),
    ...figure(profile.followers, text("người theo dõi", profile.followers === 1 ? "follower" : "followers")),
    ...(channel ? [] : subscribers),
  ]
  const tabRow = tabs.length > 1 && (
    <nav className="cp-tabs open-tabs" data-card="" aria-label={text("Nội dung hồ sơ", "Profile content")}>
      {tabs.map(([value, label]) => (
        <button
          key={value}
          ref={(button) => {
            if (button) tabButtons.current.set(value, button)
            else tabButtons.current.delete(value)
          }}
          type="button"
          aria-current={tab === value ? "page" : undefined}
          onClick={() => setTab(value)}
        >
          {label}
        </button>
      ))}
    </nav>
  )
  return (
    <div className="cp-container pf-page">
      <StreamHead {...profileMeta(profile, kind, text)} />
      <ProfileHead
        profile={withChannelPictures(profile, youtube.channel)}
        description={
          content.biography && <ReferenceText text={content.biography} about={[pageReferenceKey(profile)]} />
        }
        mark={
          profile.kind === "PLAYER" && (
            <Jersey
              name={content.name}
              lane={career?.lane}
              logoUrl={team?.logoUrl}
              logoDarkUrl={team?.logoDarkUrl}
              size={compact ? 76 : 104}
            />
          )
        }
        lights={team ? [{ src: team.logoUrl, darkSrc: team.logoDarkUrl, at: "left" }] : undefined}
        // The mark after the name says what an official channel is; the phone's bar says most other kinds.
        kicker={
          division ? (
            <DivisionMark division={division} names={TEAM_DIVISIONS} size={15} />
          ) : officialOf(profile) === "CHANNEL" || (compact && kind === barTitle(profile, text)) ? undefined : (
            kind
          )
        }
        region={region ? { code: regionKey(content.country)!, name: region } : null}
        lines={
          individual ? (
            <ProfileTeams
              pageId={profile.id}
              fallback={
                team && (
                  <ul className="pf-teams" aria-label={text("Đội tuyển", "Teams")}>
                    <li>
                      <CareerTeamLink team={team} />
                    </li>
                  </ul>
                )
              }
            />
          ) : (
            profile.kind === "TEAM" &&
            content.organizationId && <TeamOrganization organizationId={content.organizationId} />
          )
        }
        figures={figures}
        figuresPending={!!channel && youtube.pending}
        channels={
          content.links.length > 0 && (
            <ProfileSocials
              pageId={profile.id}
              links={content.links}
              shown={channel && youtube.link}
              resting={rest && youtube.link}
            />
          )
        }
        actions={
          <>
            {compact ? (
              <FollowPlus
                name={content.name}
                following={following}
                busy={follow.isPending || (authenticated && !viewer.data)}
                onToggle={(next) =>
                  signedIn(text(`Đăng nhập để theo dõi ${content.name}.`, `Sign in to follow ${content.name}.`), () =>
                    follow.mutate({ pageId: profile.id, following: next }),
                  )
                }
              />
            ) : (
              <button
                type="button"
                className={following ? "cp-button" : "cp-button cp-primary"}
                aria-pressed={following}
                disabled={follow.isPending || (authenticated && !viewer.data)}
                onClick={() =>
                  signedIn(text(`Đăng nhập để theo dõi ${content.name}.`, `Sign in to follow ${content.name}.`), () =>
                    follow.mutate({ pageId: profile.id, following: !following }),
                  )
                }
              >
                <StreamIcon name={following ? "check" : "plus"} size={16} />
                {following ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}
              </button>
            )}
            {writer && <LiveControl profile={profile} />}
            {!compact && (
              <ProfileOptions profile={profile} role={authenticated ? viewer.data?.role || undefined : undefined} />
            )}
          </>
        }
      />
      {tabRow}
      {(follow.isError || viewer.isError) && (
        <p className="cp-error" role="alert">
          {follow.error?.message || viewer.error?.message}
        </p>
      )}
      <div className="pf-main">
        {tab === "home" && (
          <ProfileOverview
            profile={profile}
            records={{ views, achievements, played, career, stints }}
            competitionsPending={!!filter && competitions.isPending}
            competitionCount={competitionCount}
            crest={team ?? { logoUrl: content.avatarUrl }}
            ownedTeams={ownedTeams}
            leads={!!channel || !!content.personRoles?.includes("CREATOR")}
            channel={
              channel ? (
                <ChannelOverview profile={profile} page={channel} open={openTab} />
              ) : youtube.link ? (
                <ProfileChannel
                  profile={profile}
                  link={youtube.link}
                  channel={youtube.channel}
                  pending={youtube.pending}
                />
              ) : (
                showsChannel && <MissingChannel profile={profile} />
              )
            }
            posts={speaks ? (posts.data?.totalElements ?? 0) : 0}
            role={viewer.data?.role || ""}
            avatarUrl={youtube.channel?.avatarUrl}
            tabs={tabs.map(([key]) => key)}
            open={openTab}
          />
        )}
        {channel && (tab === "videos" || tab === "shorts" || tab === "replays") && (
          <ChannelUploads key={tab} profile={profile} page={channel} tab={tab} />
        )}
        {tab === "posts" && (
          <ProfilePosts profile={profile} role={viewer.data?.role || ""} avatarUrl={youtube.channel?.avatarUrl} />
        )}
        {tab === "teams" && <OrganizationTeams query={ownedTeams} />}
        {tab === "history" &&
          (individual ? (
            <CareerTab stints={stints} about={pageReferenceKey(profile)} />
          ) : (
            <section aria-label={text("Lịch sử", "History")}>
              <HistoryRows items={history} links={links} about={pageReferenceKey(profile)} />
            </section>
          ))}
        {tab === "competitions" &&
          (organization ? <CompetitionList profile={profile} /> : <ProfileCompetitionSummary profile={profile} />)}
        {tab === "achievements" && <HonoursTab achievements={achievements} />}
      </div>
    </div>
  )
}
