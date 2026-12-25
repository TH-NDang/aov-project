import { useState } from "react"
import { Link, Navigate, useParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { useArrived } from "@aov/ui/hooks/use-arrived"
import type { RosterMembershipContent } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { regionName } from "../../../components/community-ui"
import { FoldButton } from "../../../components/fold-button"
import { FormerLogos } from "../../../components/former-logos"
import { MatchCard } from "../../../components/match-card"
import { PageHead, type HeadFigure } from "../../../components/page-head"
import { PlayerMark } from "../../../components/player-mark"
import { PostSpotlight } from "../../../components/post-spotlight"
import { CompetitionName } from "../../../components/competition-name"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { PageBar } from "../../../components/page-bar"
import { PageSkeleton } from "../../../components/page-skeleton"
import { EntityFollowButton, useEntityFollow } from "../../../components/entity-follow"
import { StreamShareButton } from "../../../components/stream-share-button"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamLineup } from "../../../components/team-lineup"
import { TitleShelf } from "../../../components/title-shelf"
import { entityPageQuery } from "../../../lib/community-queries"
import { matchStrip } from "../../../lib/competition-model"
import { eventFamilies } from "../../../lib/event-families"
import { competitionLineup } from "../../../lib/lineup-model"
import { nameTag } from "../../../lib/name-tag"
import { isTitleSeason, teamProfile, type TeamProfile } from "../../../lib/participant-model"
import { TEAMS_PATH } from "../../../lib/people-lists"
import { competitionQuery, teamCompetitionsQuery } from "../../../lib/tournament-api"
import { LANE_NAMES, LANES } from "../../../lib/tournament-model"
import { useNow } from "../../../lib/use-now"
import { TeamStaff } from "../components/competition-people"
import { FormMarks } from "../components/form-marks"
import { MatchGlances } from "../components/match-glances"
import { ParticipantMissing, Part, SeasonLine, ShelfPart } from "../components/participant-parts"
import { StreamHead } from "../../../components/stream-head"
import "../../../components/participant-card.css"
import { teamForm } from "../../../lib/standings-model"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"

/** Seasons shown before the rest unfold. */
const SEASONS = 12

/**
 * A team as the published competitions show it: its squad, its matches and what it has won. A team with a published
 * page of its own opens there instead.
 */
export function TeamPage() {
  const { id = "" } = useParams()
  const { text } = useStreamLocale()
  const page = useQuery(entityPageQuery("TEAM", id))
  const competitions = useQuery(teamCompetitionsQuery(id))
  const waiting = competitions.isPending || page.isPending
  // What replaces the skeleton fades in rather than jumping into place.
  const arrived = useArrived(waiting)
  if (page.data) return <Navigate to={`/pages/${page.data.code}`} replace />
  const profile = competitions.data ? teamProfile(competitions.data, id) : null
  return (
    <StreamShell bar={<PageBar title={text("Đội tuyển", "Team")} name={profile?.team.name} up={TEAMS_PATH} />}>
      <MatchGlances>
        <StreamHead
          title={
            profile
              ? text(
                  `${profile.team.name} — Đội tuyển · ${STREAM_SITE_NAME}`,
                  `${profile.team.name} — Team · ${STREAM_SITE_NAME}`,
                )
              : text(`Đội tuyển — ${STREAM_SITE_NAME}`, `Team — ${STREAM_SITE_NAME}`)
          }
          description={
            profile
              ? text(
                  `${profile.team.name}, đội tuyển Liên Quân Mobile: đội hình, lịch thi đấu và kết quả các giải.`,
                  `${profile.team.name}, Arena of Valor team: roster, schedule and tournament results.`,
                )
              : undefined
          }
          noindex={!profile && competitions.isSuccess && !page.isPending}
        />
        <div className="cp-container pt-page" data-arrived={arrived || undefined}>
          {waiting ? (
            <PageSkeleton shape="profile" label={text("Đang tải đội tuyển", "Loading the team")} />
          ) : competitions.isError ? (
            <div className="hub-state" role="alert">
              <h1>{text("Chưa tải được đội tuyển", "The team could not be loaded")}</h1>
              <p>{competitions.error.message}</p>
              <button type="button" className="cp-button" onClick={() => void competitions.refetch()}>
                {text("Thử lại", "Retry")}
              </button>
            </div>
          ) : profile ? (
            <TeamContent id={id} profile={profile} />
          ) : (
            <ParticipantMissing
              title={text("Đội tuyển chưa có giải được công bố", "The team has no published tournament yet")}
              back={text("Xem các đội tuyển", "See teams")}
              to="/teams"
            />
          )}
        </div>
      </MatchGlances>
    </StreamShell>
  )
}

function TeamContent({ id, profile }: { id: string; profile: TeamProfile }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const layout = usePageLayout()
  const [open, setOpen] = useState(false)
  const { team, seasons, titles, won, lost } = profile
  const region = regionName(team.country, languageTag)
  const followers = useEntityFollow("teams", id)
  const entries = seasons.flatMap((season) => season.entries)
  const strip = matchStrip(entries, now, 4, layout === "compact" ? 4 : 8).slice(0, layout === "compact" ? 4 : 8)
  // A wildcard or a show match counts and stands with its main event.
  const events = eventFamilies(seasons, (season) => season.view)
  const shown = open ? events : events.slice(0, SEASONS)
  const figures: HeadFigure[] = [
    ...(titles
      ? [{ value: String(titles), label: text("lần vô địch", titles === 1 ? "title" : "titles"), title: true }]
      : []),
    { value: String(events.length), label: text("giải đã tham gia", "tournaments played") },
    ...(won + lost ? [{ value: `${won}–${lost}`, label: text("thắng – thua", "won – lost") }] : []),
    ...(followers.data?.followers
      ? [
          {
            value: followers.data.followers.toLocaleString(languageTag),
            label: text("người theo dõi", followers.data.followers === 1 ? "follower" : "followers"),
          },
        ]
      : []),
  ]
  const marks = teamForm(entries, id)
  return (
    <>
      <PageHead
        tint={team.name}
        lights={[{ src: team.logoUrl, darkSrc: team.logoDarkUrl, at: "left" }]}
        up={{ to: TEAMS_PATH, name: text("Đội và tuyển thủ", "Teams and players") }}
        mark={
          <span className="pt-mark">
            <StreamImage
              src={team.logoUrl}
              darkSrc={team.logoDarkUrl}
              logo
              name={team.shortName || team.name}
              drawn={104}
            />
          </span>
        }
        kicker={text("Đội tuyển", "Team")}
        region={region && team.country ? { code: team.country, name: region } : null}
        title={team.name}
        tag={nameTag(team.name, team.shortName)}
        smallMark={
          <StreamImage
            src={team.logoUrl}
            darkSrc={team.logoDarkUrl}
            logo
            name={team.shortName || team.name}
            drawn={104}
          />
        }
        lines={
          marks.length > 0 && (
            <p className="ph-line">
              <span>{text("Gần đây", "Lately")}</span>
              <FormMarks marks={marks} />
            </p>
          )
        }
        figures={figures}
        actions={
          <>
            <StreamShareButton />
            <EntityFollowButton kind="teams" id={id} name={team.name} />
          </>
        }
      />
      <TeamSquad id={id} profile={profile} />
      <ShelfPart titles={seasons.filter(isTitleSeason)}>
        {(shelf) => (
          <TitleShelf
            titles={shelf}
            views={seasons.map((season) => season.view)}
            name={team.name}
            logoUrl={team.logoUrl}
            logoDarkUrl={team.logoDarkUrl}
          />
        )}
      </ShelfPart>
      {strip.length > 0 && (
        <Part title={text("Trận đấu", "Matches")}>
          <div className="tn-match-grid">
            {strip.map((entry) => (
              <MatchCard key={`${entry.competition.id}:${entry.match.key}`} entry={entry} context />
            ))}
          </div>
        </Part>
      )}
      <PostSpotlight about={`team:${id}`} name={team.shortName || team.name} />
      <Part title={text("Giải đã tham dự", "Tournaments played")} note={events.length.toLocaleString(languageTag)}>
        <ul className="pt-seasons">
          {shown.flatMap(({ head, parts }) =>
            [head, ...parts].map(({ view, place, record }) => (
              <SeasonLine key={view.id} view={view} place={place} main={view === head.view ? undefined : head.view}>
                {record.played > 0 &&
                  text(`${record.won} thắng, ${record.lost} thua`, `${record.won} won, ${record.lost} lost`)}
              </SeasonLine>
            )),
          )}
        </ul>
        <FoldButton
          fold={{ folds: events.length > SEASONS, open, toggle: () => setOpen(!open) }}
          more={text(`Xem thêm ${events.length - SEASONS} giải`, `Show ${events.length - SEASONS} more`)}
        />
      </Part>
      <FormerLogos teamId={id} name={team.name} />
    </>
  )
}

const order = (row: RosterMembershipContent) =>
  (row.status === "ACTIVE" ? 0 : 10) + (row.lane ? LANES.indexOf(row.lane) : 9)

/** The squad of the newest competition the team stands in, with its staff there. */
function TeamSquad({ id, profile }: { id: string; profile: TeamProfile }) {
  const { text } = useStreamLocale()
  const newest = profile.seasons[0]!.view
  const query = useQuery(competitionQuery(newest.id))
  if (!query.data) return null
  const { rosters, players, teams, tournament, people } = query.data.content
  const squad = rosters.filter((row) => row.teamId === id).sort((a, b) => order(a) - order(b))
  if (!squad.length) return null
  const note = (
    <Link to={`/competitions/${newest.id}?tab=teams`}>
      <CompetitionName view={newest} bare />
    </Link>
  )
  const lineup = competitionLineup([query.data], id)
  const others = lineup ? squad.filter((row) => !lineup.seats.some((seat) => seat.key === row.playerId)) : squad
  const list = others.length > 0 && (
    <ul className="pt-cards">
      {others.map((row) => {
        const name = players[row.playerId]?.nickname || text("Tuyển thủ", "Player")
        return (
          <li key={`${row.playerId}:${row.lane}`} className="pt-card">
            <PlayerMark name={name} lane={row.lane} size={44} />
            <span className="pt-card-text">
              <EntityPageLink kind="PLAYER" id={row.playerId} name={name} plain />
              <small>
                {row.status === "SUBSTITUTE"
                  ? text("Dự bị", "Substitute")
                  : row.lane
                    ? text(LANE_NAMES[row.lane][0], LANE_NAMES[row.lane][1])
                    : text("Chưa rõ vị trí", "Unknown position")}
              </small>
            </span>
          </li>
        )
      })}
    </ul>
  )
  const staff = <TeamStaff staff={tournament.staff} teamId={id} people={people} />
  if (!lineup)
    return (
      <Part title={text("Đội hình", "Squad")} note={note}>
        {list}
        {staff}
      </Part>
    )
  const team = teams[id]
  return (
    <TeamLineup seats={lineup.seats} logoUrl={team?.logoUrl} logoDarkUrl={team?.logoDarkUrl} note={note}>
      <div className="pt-others">
        {list}
        {staff}
      </div>
    </TeamLineup>
  )
}
