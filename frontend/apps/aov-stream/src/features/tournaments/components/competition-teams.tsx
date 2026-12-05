import { useQuery } from "@tanstack/react-query"
import type { CompetitionView, Lane, RosterMembershipContent } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { RankBadge, medalOf } from "@aov/ui/components/rank-badge"
import { CaptainBadge } from "../../../components/captain-badge"
import { EntityPageLink, GoLink } from "../../../components/go-link"
import { Stage } from "../../../components/stage"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus } from "../../../lib/competition-model"
import { competitionMatches, type CompetitionMatch } from "../../../lib/match-model"
import { finishPlaces } from "../../../lib/podium"
import { statsHref } from "../../../lib/statistics-routes"
import { teamForm, teamRecord } from "../../../lib/standings-model"
import { referenceNamesQuery } from "../../../lib/reference-api"
import { circuitOfRegion } from "../../../lib/region-circuit"
import { statisticsQuery } from "../../../lib/tournament-api"
import { LANE_NAMES } from "../../../lib/tournament-model"
import { useNow } from "../../../lib/use-now"
import { TeamStaff } from "./competition-people"
import { FormMarks } from "./form-marks"
import { RegionCircuit } from "./region-circuit"
import { Section } from "./section"
import "./competition-teams.css"

const LANE_ORDER: Lane[] = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
const ROSTER_ORDER = ["ACTIVE", "SUBSTITUTE", "UNKNOWN", "INACTIVE"]

/** Starters in lane order, then substitutes, then those not confirmed and those who do not play. */
const rosterOrder = (row: RosterMembershipContent) =>
  ROSTER_ORDER.indexOf(row.status ?? "UNKNOWN") * 10 + (row.lane ? LANE_ORDER.indexOf(row.lane) : 9)

/**
 * One member of a roster: the lane as its mark, the nickname with the captain's mark, and the standing when it is not a
 * starter.
 */
function Member({ view, row }: { view: CompetitionView; row: RosterMembershipContent }) {
  const { text } = useStreamLocale()
  const lane = row.lane ? text(LANE_NAMES[row.lane][0], LANE_NAMES[row.lane][1]) : null
  const standing =
    row.status === "SUBSTITUTE"
      ? text("Dự bị", "Substitute")
      : row.status === "INACTIVE"
        ? text("Không thi đấu", "Inactive")
        : row.status === "ACTIVE"
          ? lane
          : text("Chưa xác nhận", "Unconfirmed")
  return (
    <li data-bench={(row.status && row.status !== "ACTIVE") || undefined}>
      <span className="tn-squad-lane" title={lane ?? text("Chưa rõ vị trí", "Unknown position")}>
        {row.lane ? <HeroLaneIcon lane={row.lane} size={20} label={lane!} /> : "?"}
      </span>
      <span className="tn-squad-name">
        <EntityPageLink
          kind="PLAYER"
          id={row.playerId}
          name={view.content.players[row.playerId]?.nickname || text("Tuyển thủ", "Player")}
        />
        {row.captain && <CaptainBadge />}
      </span>
      <small>{standing}</small>
    </li>
  )
}

/**
 * A team of a competition: its logo on a stage of its own light, the place it took once the competition is over, how
 * it is doing, its roster and its staff. Where the competition counts published games, a team that has played leads to
 * its own statistics.
 */
function Squad({
  view,
  teamId,
  entries,
  counted,
  place,
}: {
  view: CompetitionView
  teamId: string
  entries: CompetitionMatch[]
  counted: boolean
  place?: string
}) {
  const { text } = useStreamLocale()
  const { tournament, plan, teams, rosters, people } = view.content
  const team = teams[teamId]
  const name = team?.name || text("Đội chưa có thông tin", "No team information yet")
  const roster = rosters.filter((row) => row.teamId === teamId).sort((a, b) => rosterOrder(a) - rosterOrder(b))
  const record = teamRecord(entries, teamId)
  const entrant = plan.entrants.find((line) => line.teamId === teamId)
  const withdrawn = entrant?.status === "WITHDRAWN"
  const came = [entrant?.pool != null && text(`Nhóm ${entrant.pool}`, `Pool ${entrant.pool}`), entrant?.note]
    .filter(Boolean)
    .join(" · ")
  return (
    <section className="tn-squad">
      <Stage
        tint={name}
        lights={[{ src: team?.logoUrl, darkSrc: team?.logoDarkUrl, at: "left" }]}
        className="tn-squad-head"
      >
        <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
        <div>
          <h2>
            <EntityPageLink kind="TEAM" id={teamId} name={name} />
          </h2>
          {place && (
            <span className="tn-squad-place">
              {medalOf(place) && <RankBadge place={place} size={24} />}
              {place === "1"
                ? text("Vô địch", "Champion")
                : place === "2"
                  ? text("Á quân", "Runner-up")
                  : text(`Hạng ${place}`, `Place ${place}`)}
            </span>
          )}
          {came && <small>{came}</small>}
          {withdrawn ? (
            <span>{text("Đã rút lui", "Withdrawn")}</span>
          ) : record.played > 0 ? (
            <span>
              {text(`${record.won} thắng, ${record.lost} thua`, `${record.won} won, ${record.lost} lost`)}
              <FormMarks marks={teamForm(entries, teamId)} />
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
      {roster.length > 0 && (
        <ul className="tn-squad-roster">
          {roster.map((row) => (
            <Member key={`${row.playerId}:${row.lane}`} view={view} row={row} />
          ))}
        </ul>
      )}
      <TeamStaff staff={tournament.staff} teamId={teamId} people={people} />
    </section>
  )
}

/**
 * The teams of a competition by the league or round they came through, as the organizer presents them. Teams with a
 * roster come first; one sentence says how many have none. Once the competition is over, its teams stand in the order
 * they finished: the places its final table or podium gives, then the most matches won.
 */
export function CompetitionTeams({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const { plan, rosters } = view.content
  const statistics = useQuery(statisticsQuery(view.id))
  const names = useQuery(referenceNamesQuery)
  const counted = (statistics.data?.games ?? 0) > 0
  if (!plan.entrants.length)
    return (
      <div className="hub-state">
        <h2>{text("Chưa có đội tham dự được công bố", "No participating teams published yet")}</h2>
      </div>
    )
  const entries = competitionMatches([view])
  const listed = new Set(rosters.map((row) => row.teamId))
  const places = competitionStatus(view.content, now) === "FINISHED" ? finishPlaces(view) : new Map<string, string>()
  const records = new Map(plan.entrants.map(({ teamId }) => [teamId, teamRecord(entries, teamId)]))
  const placeOf = (teamId: string) => Number.parseInt(places.get(teamId) ?? "", 10) || Infinity
  const finished = (a: string, b: string) =>
    places.size === 0
      ? 0
      : placeOf(a) - placeOf(b) ||
        records.get(b)!.won - records.get(a)!.won ||
        records.get(a)!.lost - records.get(b)!.lost
  const ordered = [...plan.entrants].sort(
    (a, b) => finished(a.teamId, b.teamId) || Number(listed.has(b.teamId)) - Number(listed.has(a.teamId)),
  )
  const without = plan.entrants.filter((entrant) => !listed.has(entrant.teamId)).length
  // The teams by the league or round they came through, in the order the plan first names each.
  const regions = new Map<string, typeof ordered>()
  for (const entrant of ordered) {
    const via = entrant.via || text("Khác", "Other")
    regions.set(via, [...(regions.get(via) ?? []), entrant])
  }
  return (
    <div className="tn-stack">
      {without > 0 && (
        <p className="tn-quiet">
          {without === plan.entrants.length
            ? text("Đội hình của các đội chưa được công bố.", "The teams' rosters have not been published yet.")
            : text(
                `${without} trong ${plan.entrants.length} đội chưa công bố đội hình.`,
                `${without} of ${plan.entrants.length} teams have not published a roster yet.`,
              )}
        </p>
      )}
      {regions.size > 1 ? (
        [...regions].map(([via, members]) => {
          // A region named after a circuit, such as AOG, opens it and says what the short name stands for.
          const circuit = circuitOfRegion(names.data?.items, via)
          const count = text(`${members.length} đội`, `${members.length} teams`)
          return (
            <Section
              key={via}
              title={circuit ? <RegionCircuit view={view} circuit={circuit} label={via} /> : via}
              note={circuit && circuit.name !== via ? `${circuit.name} · ${count}` : count}
            >
              <div className="tn-squads">
                {members.map((entrant) => (
                  <Squad
                    key={entrant.teamId}
                    view={view}
                    teamId={entrant.teamId}
                    entries={entries}
                    counted={counted}
                    place={places.get(entrant.teamId)}
                  />
                ))}
              </div>
            </Section>
          )
        })
      ) : (
        <div className="tn-squads">
          {ordered.map((entrant) => (
            <Squad
              key={entrant.teamId}
              view={view}
              teamId={entrant.teamId}
              entries={entries}
              counted={counted}
              place={places.get(entrant.teamId)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
