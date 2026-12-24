import { useState } from "react"
import { Link, Navigate, useParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { useArrived } from "@aov/ui/hooks/use-arrived"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { regionName } from "../../../components/community-ui"
import { FoldButton } from "../../../components/fold-button"
import { PostSpotlight } from "../../../components/post-spotlight"
import { GoLink } from "../../../components/go-link"
import { Jersey } from "../../../components/jersey"
import { PageHead } from "../../../components/page-head"
import { HonourBadge } from "../../../components/mvp-badge"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { PageBar } from "../../../components/page-bar"
import { PageSkeleton } from "../../../components/page-skeleton"
import { EntityFollowButton, useEntityFollow } from "../../../components/entity-follow"
import { StreamShareButton } from "../../../components/stream-share-button"
import { useStreamLocale } from "../../../components/stream-locale"
import { TitleShelf } from "../../../components/title-shelf"
import { entityPageQuery } from "../../../lib/community-queries"
import { eventFamilies } from "../../../lib/event-families"
import { isTitleSeason, playerProfile, playerStints, type PlayerProfile } from "../../../lib/participant-model"
import { TEAMS_PATH } from "../../../lib/people-lists"
import { playerCompetitionsQuery } from "../../../lib/tournament-api"
import { LANE_NAMES } from "../../../lib/tournament-model"
import { ParticipantMissing, Part, SeasonLine, ShelfPart } from "../components/participant-parts"
import { StreamHead } from "../../../components/stream-head"
import { PlayerNumbers } from "../../../components/player-numbers"
import "../../../components/participant-card.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { playerName } from "@aov/ui/lib/player-name"
import { TeamName } from "../../../components/team-name"

/** Seasons shown before the rest unfold. */
const SEASONS = 12

/**
 * A player as the published competitions show it: the teams that registered them, what they won and their awards.
 * Nicknames only: the page shows no photo and no real name. A player with a published page opens there instead.
 */
export function PlayerPage() {
  const { id = "" } = useParams()
  const { text } = useStreamLocale()
  const page = useQuery(entityPageQuery("PLAYER", id))
  const competitions = useQuery(playerCompetitionsQuery(id))
  const waiting = competitions.isPending || page.isPending
  // What replaces the skeleton fades in rather than jumping into place.
  const arrived = useArrived(waiting)
  if (page.data) return <Navigate to={`/pages/${page.data.code}`} replace />
  const profile = competitions.data ? playerProfile(competitions.data, id) : null
  return (
    <StreamShell bar={<PageBar title={text("Tuyển thủ", "Player")} name={profile?.player.nickname} up={TEAMS_PATH} />}>
      <StreamHead
        title={
          profile
            ? text(
                `${profile.player.nickname} — Tuyển thủ · AOV Stream`,
                `${profile.player.nickname} — Player · AOV Stream`,
              )
            : text("Tuyển thủ — AOV Stream", "Player — AOV Stream")
        }
        description={
          profile
            ? text(
                `${profile.player.nickname}, tuyển thủ Liên Quân Mobile: đội tuyển, các giải đã thi đấu và thành tích.`,
                `${profile.player.nickname}, Arena of Valor player: teams, tournaments played and achievements.`,
              )
            : undefined
        }
        noindex={!profile && competitions.isSuccess && !page.isPending}
      />
      <div className="cp-container pt-page" data-arrived={arrived || undefined}>
        {waiting ? (
          <PageSkeleton shape="profile" label={text("Đang tải tuyển thủ", "Loading the player")} />
        ) : competitions.isError ? (
          <div className="hub-state" role="alert">
            <h1>{text("Chưa tải được tuyển thủ", "The player could not be loaded")}</h1>
            <p>{competitions.error.message}</p>
            <button type="button" className="cp-button" onClick={() => void competitions.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : profile ? (
          <PlayerBody profile={profile} />
        ) : (
          <ParticipantMissing
            title={text("Tuyển thủ chưa có giải được công bố", "The player has no published tournament yet")}
            back={text("Xem các tuyển thủ", "See players")}
            to="/players"
          />
        )}
      </div>
    </StreamShell>
  )
}

function PlayerBody({ profile }: { profile: PlayerProfile }) {
  const { text, languageTag } = useStreamLocale()
  const layout = usePageLayout()
  const [open, setOpen] = useState(false)
  const { player, lane, seasons, titles, mvps, awards } = profile
  const { id = "" } = useParams()
  const followers = useEntityFollow("players", id)
  const region = regionName(player.country, languageTag)
  const stints = playerStints(seasons)
  const now = stints[0]
  // A wildcard or a show match counts and stands with its main event.
  const events = eventFamilies(seasons, (season) => season.view)
  const shown = open ? events : events.slice(0, SEASONS)
  const figures = [
    { value: titles, label: text("lần vô địch", titles === 1 ? "title" : "titles"), title: true },
    { value: events.length, label: text("giải đã tham gia", "tournaments played") },
    { value: mvps, label: text("lần Player of the Match", "Player of the Match awards") },
    { value: awards, label: text("giải cá nhân", "awards") },
    { value: followers.data?.followers ?? 0, label: text("người theo dõi", "followers") },
  ].flatMap(({ value, ...figure }) => (value ? [{ ...figure, value: value.toLocaleString(languageTag) }] : []))
  return (
    <>
      <PageHead
        tint={player.nickname}
        lights={now ? [{ src: now.team.logoUrl, darkSrc: now.team.logoDarkUrl, at: "left" }] : []}
        up={{ to: TEAMS_PATH, name: text("Đội và tuyển thủ", "Teams and players") }}
        mark={
          <Jersey
            name={player.nickname}
            lane={lane}
            logoUrl={now?.team.logoUrl}
            logoDarkUrl={now?.team.logoDarkUrl}
            size={layout === "compact" ? 76 : 104}
          />
        }
        kicker={lane ? text(LANE_NAMES[lane][0], LANE_NAMES[lane][1]) : text("Tuyển thủ", "Player")}
        region={region && player.country ? { code: player.country, name: region } : null}
        title={player.nickname}
        smallMark={
          <Jersey
            name={player.nickname}
            lane={lane}
            logoUrl={now?.team.logoUrl}
            logoDarkUrl={now?.team.logoDarkUrl}
            size={30}
          />
        }
        lines={
          now && (
            <p className="ph-line">
              <GoLink className="hub-go-pill pt-head-team" to={`/teams/${now.teamId}`}>
                <StreamImage
                  src={now.team.logoUrl}
                  darkSrc={now.team.logoDarkUrl}
                  logo
                  name={now.team.shortName || now.team.name}
                />
                <TeamName team={now.team} />
              </GoLink>
            </p>
          )
        }
        figures={figures}
        actions={
          <>
            <StreamShareButton />
            <EntityFollowButton kind="players" id={id} name={player.nickname} />
          </>
        }
      />
      <ShelfPart titles={seasons.filter(isTitleSeason)}>
        {(shelf) => (
          <TitleShelf
            titles={shelf}
            views={seasons.map((season) => season.view)}
            teams
            name={player.nickname}
            logoUrl={now?.team.logoUrl}
            logoDarkUrl={now?.team.logoDarkUrl}
          />
        )}
      </ShelfPart>
      <PlayerNumbers playerId={id} className="pt-part" />
      {stints.length > 0 && (
        <Part title={text("Các đội đã thi đấu", "Teams")}>
          <ul className="pt-cards">
            {stints.map((stint, index) => (
              <li key={`${stint.teamId}:${index}`} className="pt-card">
                <StreamImage
                  src={stint.team.logoUrl}
                  darkSrc={stint.team.logoDarkUrl}
                  logo
                  name={stint.team.shortName || stint.team.name}
                />
                <span className="pt-card-text">
                  <Link to={`/teams/${stint.teamId}`}>
                    <TeamName team={stint.team} />
                  </Link>
                  <small>
                    <MetaFacts
                      facts={[
                        stint.from && {
                          key: "years",
                          icon: <StreamIcon name="calendar" size={13} />,
                          value: stint.from === stint.to ? stint.from : `${stint.from}–${stint.to}`,
                        },
                        {
                          key: "seasons",
                          icon: <StreamIcon name="trophy" size={13} />,
                          value: text(
                            `${stint.seasons} giải`,
                            `${stint.seasons} ${stint.seasons === 1 ? "tournament" : "tournaments"}`,
                          ),
                        },
                      ]}
                    />
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </Part>
      )}
      <PostSpotlight about={`player:${id}`} name={player.nickname} />
      <Part title={text("Giải đã tham dự", "Tournaments played")} note={events.length.toLocaleString(languageTag)}>
        <ul className="pt-seasons">
          {shown.flatMap(({ head, parts }) =>
            [head, ...parts].map(({ view, place, team, teamId, awards: won, mvps: best, shownName }) => (
              <SeasonLine key={view.id} view={view} place={place} main={view === head.view ? undefined : head.view}>
                {shownName && playerName(shownName) !== player.nickname && (
                  <span className="pt-shown-name">
                    {text(`Thi đấu với tên ${playerName(shownName)}`, `Played as ${playerName(shownName)}`)}
                  </span>
                )}
                {won.map((title) => (
                  <span key={title} className="pt-award">
                    <StreamIcon name="trophy" size={13} />
                    {title}
                  </span>
                ))}
                {best > 0 && (
                  <span className="pt-award">
                    <HonourBadge honour="POTM" />
                    {`×${best}`}
                  </span>
                )}
                {team && teamId && (
                  <GoLink plain to={`/teams/${teamId}`}>
                    <StreamImage
                      src={team.logoUrl}
                      darkSrc={team.logoDarkUrl}
                      logo
                      name={team.shortName || team.name}
                    />
                    {team.shortName || team.name}
                  </GoLink>
                )}
              </SeasonLine>
            )),
          )}
        </ul>
        <FoldButton
          fold={{ folds: events.length > SEASONS, open, toggle: () => setOpen(!open) }}
          more={text(`Xem thêm ${events.length - SEASONS} giải`, `Show ${events.length - SEASONS} more`)}
        />
      </Part>
      <p className="tn-quiet">
        {text(
          "Theo danh sách đăng ký của từng giải, không khẳng định tuyển thủ đã ra sân từng trận.",
          "From each tournament's registered rosters, which do not confirm that the player played in each match.",
        )}
      </p>
    </>
  )
}
