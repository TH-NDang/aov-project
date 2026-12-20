import type { ReactNode } from "react"
import {
  personRoleLabels,
  staffRoles,
  type CompetitionView,
  type Lane,
  type RosterMembershipContent,
} from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { RankBadge, medalOf } from "@aov/ui/components/rank-badge"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Abbr } from "../../../components/abbr"
import { FoldButton } from "../../../components/fold-button"
import { useEntryState } from "../../../lib/use-entry-state"
import { CaptainBadge } from "../../../components/captain-badge"
import { personRoleEnglish } from "../../../components/community-ui"
import { TeamName } from "../../../components/team-name"
import { EntityPageLink, GoLink } from "../../../components/go-link"
import { PlayerMark } from "../../../components/player-mark"
import { Stage } from "../../../components/stage"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { bracketRoundName } from "../../../lib/bracket-model"
import { teamStaff, type StaffEntry } from "../../../lib/crew-model"
import { stageName } from "../../../lib/match-labels"
import type { CompetitionMatch } from "../../../lib/match-model"
import { matchRound } from "../../../lib/match-schedule"
import type { TeamEnd } from "../../../lib/podium"
import { statsHref } from "../../../lib/statistics-routes"
import { teamRecord } from "../../../lib/standings-model"
import { LANE_NAMES } from "../../../lib/tournament-model"
import { placeSpan } from "@aov/community-contracts/prize-lines"
import { EntrySourceLine, PlaceWords, TeamOnward } from "./qualification-links"
import "./squad-card.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { StreamIcon } from "../../../components/stream-icon"
import { Tip } from "../../../components/stream-tip"
import { useQuery } from "@tanstack/react-query"
import { playerGames } from "../../../lib/player-games"
import { lineupsQuery } from "../../../lib/tournament-api"
import { HeroPortrait } from "./hero-portrait"

/**
 * What a player did at the competition, at the end of their row: the heroes they played most, then the games that named
 * them MVP and, under them, their games where they missed some their team played (`full`, the most any of its players
 * played); each says its games, and the games their wins, when pointed at. A player without a published game keeps the
 * cell empty.
 */
function SeatGames({ view, playerId, full }: { view: CompetitionView; playerId: string; full: number }) {
  const { text, languageTag } = useStreamLocale()
  const lineups = useQuery(lineupsQuery(view.id))
  if (!lineups.data) return <span />
  const { played, won, mvps, most } = playerGames(lineups.data, playerId)
  if (!played) return <span />
  // Five starters who played every game would say the same count five times; the team's record already says it.
  const counted = played < full
  const number = (value: number) => value.toLocaleString(languageTag)
  return (
    <span className="tn-squad-games">
      <span className="tn-squad-heroes">
        {most.map(({ hero, count }) => (
          <Tip
            key={hero.id ?? hero.name}
            label={hero.name}
            line={text(`${number(count)} ván`, `${number(count)} games`)}
          >
            <span tabIndex={0}>
              <HeroPortrait hero={hero} />
            </span>
          </Tip>
        ))}
      </span>
      {(counted || mvps > 0) && (
        <Tip
          label={text(`${number(played)} ván, thắng ${number(won)}`, `${number(played)} games, won ${number(won)}`)}
          line={mvps ? text(`MVP ở ${number(mvps)} ván`, `MVP in ${number(mvps)} games`) : undefined}
        >
          <span className="tn-squad-played" tabIndex={0}>
            {mvps > 0 ? (
              <span>
                <b>{number(mvps)}</b> <small>MVP</small>
              </span>
            ) : (
              <span>
                <b>{number(played)}</b> <small>{text("ván", "games")}</small>
              </span>
            )}
            {mvps > 0 && counted && <small>{text(`${number(played)} ván`, `${number(played)} games`)}</small>}
          </span>
        </Tip>
      )}
    </span>
  )
}

const LANE_ORDER: Lane[] = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
const ROSTER_ORDER = ["ACTIVE", "SUBSTITUTE", "UNKNOWN", "INACTIVE"]

/** Starters in lane order, then substitutes, then those not confirmed and those who do not play. */
const rosterOrder = (row: RosterMembershipContent) =>
  ROSTER_ORDER.indexOf(row.status ?? "UNKNOWN") * 10 + (row.lane ? LANE_ORDER.indexOf(row.lane) : 9)

/**
 * One member of a roster: the lane as its mark, the nickname with the captain's mark and the standing when it is not a
 * starter, then what they did at the competition. The nickname shows the player at a glance before it opens their page.
 */
function Member({ view, row, full }: { view: CompetitionView; row: RosterMembershipContent; full: number }) {
  const { text } = useStreamLocale()
  const lane = row.lane ? text(LANE_NAMES[row.lane][0], LANE_NAMES[row.lane][1]) : null
  // A starter's lane is said by its mark; only a player who does not start says their standing.
  const standing =
    row.status === "ACTIVE"
      ? null
      : row.status === "SUBSTITUTE"
        ? text("Dự bị", "Substitute")
        : row.status === "INACTIVE"
          ? text("Không thi đấu", "Inactive")
          : text("Chưa xác nhận", "Unconfirmed")
  return (
    <li data-bench={(row.status && row.status !== "ACTIVE") || undefined}>
      <Tip label={lane ?? text("Chưa rõ vị trí", "Unknown position")}>
        <span className="tn-squad-lane">
          {row.lane ? <HeroLaneIcon lane={row.lane} size={20} label={lane!} /> : "?"}
        </span>
      </Tip>
      <span className="tn-squad-name">
        <EntityPageLink
          kind="PLAYER"
          id={row.playerId}
          name={view.content.players[row.playerId]?.nickname || text("Tuyển thủ", "Player")}
        />
        {row.captain && <CaptainBadge />}
        {standing && <small className="tn-squad-standing">{standing}</small>}
      </span>
      <SeatGames view={view} playerId={row.playerId} full={full} />
    </li>
  )
}

/**
 * The role of one of a team's staff, short: the first part of the title the record gives (a stored title may add its
 * group after a middle dot), its Vietnamese word for coach shortened to HLV and a long analyst's title to one word,
 * which says the whole title when pointed at; the name of the role where the record gives no title.
 */
function StaffRole({ row }: { row: StaffEntry }) {
  const { text } = useStreamLocale()
  const parts = row.title?.split(" · ").filter(Boolean) ?? []
  // vi-only: staff titles are written in Vietnamese in the records; a coach is shortened to HLV, an analyst's long
  // title to the one word for an analyst.
  const short = parts[0]
    ?.replace(/huấn luyện viên/iu, "HLV")
    .replace(/^chuyên viên phân tích( đội tuyển)?$/iu, "Phân tích viên")
  const [shown, long] = parts.length
    ? [short!, parts.join(", ")]
    : row.role === "COACH"
      ? [text("HLV", "Coach"), text("Huấn luyện viên", "Coach")]
      : [text(personRoleLabels[row.role], personRoleEnglish[row.role]), ""]
  return long && shown !== long ? <Abbr short={shown} long={long} /> : shown
}

/** One of a team's staff after its players: a round mark where a player's lane stands, the name, and the role. */
function Staff({ row }: { row: StaffEntry }) {
  return (
    <li data-staff="">
      <span className="tn-squad-lane">
        <PlayerMark name={row.name} size={20} round />
      </span>
      <span className="tn-squad-name">
        <GoLink to={row.href}>{row.name}</GoLink>
      </span>
      <small>
        <StaffRole row={row} />
      </small>
    </li>
  )
}

/**
 * The place a team took once the competition is over: its medal or its number, and the word for it. A team without
 * one says, more quietly, where a stage left it: through, out in a round of the bracket, out of a table at its place,
 * or out of a stage played on records.
 */
export function SquadPlace({
  place,
  end,
  finished,
  of,
}: {
  place?: string
  end?: TeamEnd
  finished: boolean
  /** The competition's name, for what a place says when pointed at. */
  of: string
}) {
  const { text, languageTag } = useStreamLocale()
  const span = placeSpan(place)
  if (place)
    return (
      <span className="tn-squad-place">
        {medalOf(place) && <RankBadge place={place} size={24} />}
        {place === "1" ? (
          text("Vô địch", "Champion")
        ) : place === "2" ? (
          text("Á quân", "Runner-up")
        ) : span ? (
          <PlaceWords place={span[0]} placeTo={span[1]} of={of} />
        ) : (
          text(`Hạng ${place}`, `Place ${place}`)
        )}
      </span>
    )
  if (!end) return null
  const stage = stageName(end.stage.name)
  const round = end.round ? bracketRoundName(end.round, languageTag) : end.out && matchRound(end.out, languageTag)
  return (
    <span className="tn-squad-place" data-end={end.ends}>
      {end.ends === "through"
        ? text("Đi tiếp", "Through")
        : round
          ? text(`Dừng ở ${round}`, `Out in ${round}`)
          : end.rank != null
            ? text(`Hạng ${end.rank} ở ${stage}`, `Place ${end.rank} in ${stage}`)
            : finished
              ? text(`Dừng ở ${stage}`, `Out in ${stage}`)
              : text("Bị loại", "Out")}
    </span>
  )
}

/**
 * A team of a competition: its logo on a stage of its own light, the place it took or where a stage left it, where it
 * came from, how it is doing, then its roster with its staff after the players. Where the competition counts published
 * games, a team that has played leads to its own statistics.
 */
export function Squad({
  view,
  teamId,
  entries,
  counted,
  finished,
  place,
  end,
  region,
  sourceAbove = false,
  marked = false,
}: {
  view: CompetitionView
  teamId: string
  entries: CompetitionMatch[]
  counted: boolean
  finished: boolean
  place?: string
  end?: TeamEnd
  /** The region it came through, put first on the line of where it came from, where that line does not name it. */
  region?: ReactNode
  /** The heading above the card names the competition it came through, so the card says its place only. */
  sourceAbove?: boolean
  /** Named in the list of the page's parts, where the cards stand one under another. */
  marked?: boolean
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [open, setOpen] = useEntryState<boolean>(`squad:${teamId}`, false)
  const { tournament, plan, teams, rosters, people } = view.content
  const team = teams[teamId]
  const name = team?.name || text("Đội chưa có thông tin", "No team information yet")
  const roster = rosters.filter((row) => row.teamId === teamId).sort((a, b) => rosterOrder(a) - rosterOrder(b))
  const lineups = useQuery(lineupsQuery(view.id))
  // The most games any of its players played: a player who played that many needs no count of their own.
  const full = lineups.data ? Math.max(0, ...roster.map((row) => playerGames(lineups.data, row.playerId).played)) : 0
  const staff = teamStaff(tournament.staff, teamId, people, staffRoles)
  // A phone shows the starters first; who sits on the bench and the staff open on asking.
  const aside = roster.filter((row) => row.status && row.status !== "ACTIVE").length + staff.length
  const folded = compact && aside > 0 && !open
  const record = teamRecord(entries, teamId)
  const entrant = plan.entrants.find((line) => line.teamId === teamId)
  const withdrawn = entrant?.status === "WITHDRAWN"
  // A recorded source says where the team came from and opens it; the editor's note stands in for one otherwise.
  const came =
    entrant?.source && view.qualification?.sources[entrant.source.tournamentId] ? (
      <EntrySourceLine view={view} teamId={teamId} placeOnly={sourceAbove} />
    ) : (
      entrant?.note
    )
  // The pot a team was drawn from belongs to the draw, on the schedule; pointing at the line still says it.
  const pool =
    entrant?.pool != null ? text(`Nhóm ${entrant.pool} khi bốc thăm`, `Pool ${entrant.pool} in the draw`) : undefined
  return (
    <section className="tn-squad" data-toc={marked ? team?.shortName || name : undefined}>
      <Stage
        tint={name}
        lights={[{ src: team?.logoUrl, darkSrc: team?.logoDarkUrl, at: "left" }]}
        className="tn-squad-head"
      >
        <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
        <div>
          <h2>
            {/* The card is the team's own: a glance at it would show what the card shows. */}
            <EntityPageLink kind="TEAM" id={teamId} name={name} still>
              <TeamName wide={name} compact={team?.shortName || name} />
            </EntityPageLink>
          </h2>
          <SquadPlace place={place} end={end} finished={finished} of={tournament.name} />
          {finished && <TeamOnward view={view} teamId={teamId} place={place} />}
          {(region || came) && (
            <small>
              <MetaFacts
                facts={[
                  !!region && { key: "region", icon: <StreamIcon name="globe" size={13} />, value: region },
                  !!came && {
                    key: "came",
                    icon: <StreamIcon name="flag" size={13} />,
                    value: (
                      <Tip label={pool}>
                        <span>{came}</span>
                      </Tip>
                    ),
                  },
                ]}
              />
            </small>
          )}
          {withdrawn ? (
            <span>{text("Đã rút lui", "Withdrawn")}</span>
          ) : record.played > 0 ? (
            <span>
              <Tip
                label={text(
                  `${record.won} trận thắng, ${record.lost} trận thua`,
                  `${record.won} matches won, ${record.lost} lost`,
                )}
                line={text(`Trong ${record.played} trận đã đấu ở giải này`, `Of ${record.played} played here`)}
              >
                <span>
                  {text(`${record.won} thắng, ${record.lost} thua`, `${record.won} won, ${record.lost} lost`)}
                </span>
              </Tip>
              <Tip
                label={text(
                  `${record.gamesWon} ván thắng, ${record.gamesLost} ván thua`,
                  `${record.gamesWon} games won, ${record.gamesLost} lost`,
                )}
              >
                <small>
                  {text(`ván ${record.gamesWon}–${record.gamesLost}`, `games ${record.gamesWon}–${record.gamesLost}`)}
                </small>
              </Tip>
              {counted && (
                <GoLink
                  to={statsHref(view.id, { part: "teams", team: teamId })}
                  aria-label={text(`Thống kê của ${name} ở giải này`, `Statistics of ${name} in this tournament`)}
                >
                  {text("Thống kê", "Statistics")}
                </GoLink>
              )}
            </span>
          ) : null}
        </div>
      </Stage>
      {(roster.length > 0 || staff.length > 0) && (
        <ul className="tn-squad-roster">
          {roster
            .filter((row) => !folded || !row.status || row.status === "ACTIVE")
            .map((row) => (
              <Member key={`${row.playerId}:${row.lane}`} view={view} row={row} full={full} />
            ))}
          {!folded && staff.map((row) => <Staff key={`${row.pageId}:${row.role}`} row={row} />)}
        </ul>
      )}
      {compact && aside > 0 && (
        <div className="tn-squad-more">
          <FoldButton
            fold={{ folds: true, open, toggle: () => setOpen(!open) }}
            more={text(`Dự bị và ban huấn luyện (${aside})`, `Bench and staff (${aside})`)}
          />
        </div>
      )}
    </section>
  )
}
