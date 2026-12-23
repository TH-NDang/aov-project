import { Link, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { usePagePictures } from "../../../lib/page-pictures"
import { referenceNamesQuery } from "../../../lib/reference-api"
import { pageReferenceKey, plainReferences } from "../../../lib/reference-model"
import { STREAM_SITE_NAME, pageSummary } from "../../../lib/stream-head"
import { regionKey, regionName } from "../../../components/community-ui"
import { ReferenceText } from "../../../components/reference-text"
import { useTournamentsPlace } from "../../../components/place-trail"
import { ProfileHead } from "./profile-head"
import { LiveBlock } from "./profile-home"
import { PageFollowButton } from "./page-follow"
import { ProfileOptions } from "./profile-options"
import { HistoryRows } from "./profile-records"
import { competitionLinks, distinctHistory } from "../model/profile-records-model"
import { ProfileSocials } from "./profile-socials"
import { championBanners } from "../../../lib/season-map"
import { competitionChampion } from "../../../lib/champion-model"
import { seasonName } from "../../../lib/season-name"
import { circuitIdOf } from "../../../lib/directory-model"
import { competitionCatalogQuery } from "../../../lib/tournament-api"
import { CircuitHonours } from "./circuit-honours"
import { Crest } from "../../../components/crest"
import { StreamHead } from "../../../components/stream-head"
import { TeamName } from "../../../components/team-name"
import "./community.css"
import "./community-profile.css"

/**
 * A circuit's page: its head says what it is, with the introduction under the name and the organization whose
 * channels it shares; then its seasons, which are what a reader comes for. The sources are behind ⋯. The history tab
 * only exists for circuits that have milestones.
 */
export function CircuitProfile({ profile }: { profile: CommunityProfile }) {
  const { text, languageTag } = useStreamLocale()
  const content = profile.content!
  const [params, setParams] = useSearchParams()
  const history = distinctHistory(content.history)
  // The overview lists the seasons, so `?tab=seasons` and any other unknown tab open it.
  const tab = params.get("tab") === "history" && history.length ? "history" : "overview"
  const catalog = useQuery(competitionCatalogQuery)
  const views = (catalog.data ?? []).filter((view) => circuitIdOf(view) === profile.id)
  const published = useQuery(referenceNamesQuery).data?.items
  const seasonCount = views.filter((view) => !view.content.tournament.parentTournamentId).length
  const region = regionName(content.country, languageTag)
  const selectTab = (value: "overview" | "history") =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value === "overview") next.delete("tab")
      else next.set("tab", value)
      return next
    })
  const compact = usePageLayout() === "compact"
  const tournaments = useTournamentsPlace()
  const tabRow = history.length > 0 && (
    <nav className="cp-tabs" data-card="" aria-label={text("Nội dung hệ thống giải", "Tournament circuit content")}>
      <button
        type="button"
        aria-current={tab === "overview" ? "page" : undefined}
        onClick={() => selectTab("overview")}
      >
        {text("Tổng quan", "Overview")}
      </button>
      <button type="button" aria-current={tab === "history" ? "page" : undefined} onClick={() => selectTab("history")}>
        {text("Lịch sử", "History")}
      </button>
    </nav>
  )
  return (
    <article className="cp-container pf-page">
      <StreamHead
        title={text(
          `${content.name} — Hệ thống giải · ${STREAM_SITE_NAME}`,
          `${content.name} — Tournament circuit · ${STREAM_SITE_NAME}`,
        )}
        description={
          pageSummary(plainReferences(content.biography ?? "")) ||
          text(
            `${content.name}: các mùa giải, lịch thi đấu và kết quả Liên Quân Mobile.`,
            `${content.name}: seasons, schedule and results of Arena of Valor tournaments.`,
          )
        }
      />
      <ProfileHead
        profile={profile}
        up={tournaments}
        kicker={!compact && text("Hệ thống giải", "Tournament circuit")}
        region={region ? { code: regionKey(content.country)!, name: region } : null}
        figures={[
          ...(seasonCount
            ? [{ value: String(seasonCount), label: text("mùa giải", seasonCount === 1 ? "season" : "seasons") }]
            : []),
          ...(profile.followers
            ? [
                {
                  value: profile.followers.toLocaleString(languageTag),
                  label: text("người theo dõi", profile.followers === 1 ? "follower" : "followers"),
                },
              ]
            : []),
        ]}
        channels={content.links.length > 0 && <ProfileSocials pageId={profile.id} links={content.links} />}
        description={
          content.biography && <ReferenceText text={content.biography} about={[pageReferenceKey(profile)]} />
        }
        lines={
          content.channelOrganizationId && (
            <p className="ph-line">
              {text("Kênh dùng chung với", "Shares the channels of")}{" "}
              <CircuitChannelOrganization id={content.channelOrganizationId} />
            </p>
          )
        }
        aside={<Holder views={views} name={content.name} />}
        actions={
          <>
            <PageFollowButton profile={profile} />
            {!compact && <ProfileOptions profile={profile} />}
          </>
        }
      />
      {tabRow}
      {tab === "history" ? (
        <section aria-label={text("Lịch sử hệ thống giải", "Tournament circuit history")}>
          <HistoryRows items={history} links={competitionLinks(views, published)} about={pageReferenceKey(profile)} />
        </section>
      ) : (
        <div className="pf-main">
          {profile.live && <LiveBlock live={profile.live} name={content.name} />}
          <CircuitSeasons query={catalog} views={views} name={content.name} />
        </div>
      )}
    </article>
  )
}

/** The team that holds the circuit now, at the other end of its stage. */
function Holder({ views, name }: { views: CompetitionView[]; name: string }) {
  const { text } = useStreamLocale()
  // The holder keeps the title while the next season is on, though the banner of the directory shows that season.
  const held = championBanners(views)[0]?.held
  const won = held && competitionChampion(held)
  if (!held || !won) return null
  return (
    <Link className="pf-holder" to={`/competitions/${held.id}`}>
      <Crest team={won.winner} />
      <span>
        <span>{text("Đương kim vô địch", "Reigning champion")}</span>
        <strong>
          <TeamName team={won.winner} />
        </strong>
        <span>{seasonName(held.content.tournament.name, name)}</span>
      </span>
    </Link>
  )
}

/** The seasons of a circuit once the catalog is read, or why there are none. */
function CircuitSeasons({
  query,
  views,
  name,
}: {
  query: { isPending: boolean; isError: boolean; refetch: () => unknown }
  views: CompetitionView[]
  name: string
}) {
  const { text } = useStreamLocale()
  if (query.isPending)
    return <div className="hub-skeleton-rows" role="status" aria-label={text("Đang tải mùa giải", "Loading seasons")} />
  if (query.isError)
    return (
      <div className="hub-state" role="alert">
        <h2>{text("Chưa tải được các mùa giải", "The seasons could not be loaded")}</h2>
        <button type="button" className="cp-button" onClick={() => void query.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  if (!views.length)
    return (
      <p className="pf-note">
        {text("Hệ thống giải này chưa có mùa nào được công bố.", "No season of this circuit has been published yet.")}
      </p>
    )
  return <CircuitHonours views={views} circuit={name} />
}

function CircuitChannelOrganization({ id }: { id: string }) {
  const { text } = useStreamLocale()
  const organization = useQuery({
    queryKey: communityKeys.publicPage(id),
    queryFn: () => communityApi.page(id),
  })
  const { avatarUrl } = usePagePictures(organization.data)
  if (organization.isPending) return <span role="status">{text("Đang tải…", "Loading…")}</span>
  if (organization.isError || organization.data.kind !== "ORGANIZATION")
    return <span>{text("Chưa được công bố", "Not published yet")}</span>
  const profile = organization.data
  return (
    <Link className="cp-organizer" to={`/pages/${profile.code}`}>
      {avatarUrl && <img src={avatarUrl} alt="" />}
      {profile.content?.name || profile.code}
    </Link>
  )
}
