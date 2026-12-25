import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { entrantSource, type CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus } from "../../../lib/competition-model"
import { competitionMatches } from "../../../lib/match-model"
import { finishOrder, finishRanges, teamEnds } from "../../../lib/podium"
import { referenceNamesQuery } from "../../../lib/reference-api"
import { circuitOfRegion } from "../../../lib/region-circuit"
import { statisticsQuery } from "../../../lib/tournament-api"
import { useNow } from "../../../lib/use-now"
import { useSidewaysPlace } from "../../../lib/use-sideways-place"
import { QualificationName } from "./qualification-links"
import { RegionCircuit } from "./region-circuit"
import { Section } from "./section"
import { Squad } from "./squad-card"
import { SquadPicks, type PickedTeam } from "./squad-picks"
import "./competition-teams.css"
import { MetaCount } from "@aov/ui/components/meta-facts"

type Entrant = CompetitionView["content"]["plan"]["entrants"][number]

/**
 * The teams of one region under its heading. On a phone they stand in a row that slides, one card in view, and their
 * logos beside the heading bring each card into view. Back from a team, a coach or a player, the row stands where it
 * was left; a first visit opens it at its first card.
 */
function RegionRow({
  id,
  title,
  note,
  toc,
  teams,
  children,
}: {
  /** The competition, whose rows each keep their own place. */
  id: string
  title: ReactNode
  note: ReactNode
  toc: string
  teams: PickedTeam[]
  children: ReactNode
}) {
  const compact = usePageLayout() === "compact"
  const row = useRef<HTMLDivElement>(null)
  useSidewaysPlace(row, `teams row:${id}:${toc}`, () => null, teams.length)
  return (
    <Section title={title} note={note} toc={toc} control={compact && <SquadPicks row={row} teams={teams} />}>
      <div className="tn-squads" data-swipe="" ref={row}>
        {children}
      </div>
    </Section>
  )
}

/** The competition every one of the teams came through, when the plan names the same one for all of them. */
function sharedSource(members: Entrant[], view: CompetitionView) {
  const ids = new Set(members.map((entrant) => entrant.source?.tournamentId ?? ""))
  const [id] = ids
  return ids.size === 1 && id ? (view.qualification?.sources[id] ?? null) : null
}

/** Whether a grid stands in one column, read again as its width changes. */
function useOneColumn(grid: HTMLElement | null) {
  const [one, setOne] = useState(false)
  useLayoutEffect(() => {
    if (!grid) return
    const read = () => setOne(getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length === 1)
    read()
    const watch = new ResizeObserver(read)
    watch.observe(grid)
    return () => watch.disconnect()
  }, [grid])
  return one
}

/**
 * The teams of a competition by the league or round they came through, as the organizer presents them. Teams with a
 * roster come first; one sentence says how many have none. Once the competition is over, its teams stand in one list
 * in the order they finished, each saying its place or where it went out.
 */
export function CompetitionTeams({ view }: { view: CompetitionView }) {
  const { text, eventName } = useStreamLocale()
  const now = useNow()
  const compact = usePageLayout() === "compact"
  // The cards of the one list are named in the list of the page's parts only while they stand one under another.
  const [list, setList] = useState<HTMLDivElement | null>(null)
  const oneColumn = useOneColumn(list)
  const { plan, rosters, teams } = view.content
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
  const finished = competitionStatus(view.content, now) === "FINISHED"
  const places = finished ? finishRanges(view, now) : new Map<string, string>()
  const ends = teamEnds(view, now)
  const finish = finished ? finishOrder(view, places) : () => 0
  const ordered = [...plan.entrants].sort(
    (a, b) => finish(a.teamId, b.teamId) || Number(listed.has(b.teamId)) - Number(listed.has(a.teamId)),
  )
  const without = plan.entrants.filter((entrant) => !listed.has(entrant.teamId)).length
  // The teams by the league or round they came through, in the order the plan first names each.
  const regions = new Map<string, Entrant[]>()
  for (const entrant of ordered) {
    // A team that names its source without a word to group by stands with the league it came through, or with the
    // round itself when that is no league of a region, such as the event's own Wildcard.
    const source = entrantSource(entrant, view.qualification)
    const league = source?.circuit?.region ? eventName(source.circuit.shortName || source.circuit.name) : null
    const via = entrant.via || league || source?.name || text("Khác", "Other")
    regions.set(via, [...(regions.get(via) ?? []), entrant])
  }
  // A region named after a circuit, such as AOG, opens it and says what the short name stands for.
  const regionName = (via: string, small = false) => {
    const circuit = circuitOfRegion(names.data?.items, via)
    return circuit ? <RegionCircuit view={view} circuit={circuit} label={via} small={small} /> : via
  }
  const squad = (entrant: Entrant, own: { region?: ReactNode; marked?: boolean; sourceAbove?: boolean } = {}) => {
    const end = ends.get(entrant.teamId)
    return (
      <Squad
        key={entrant.teamId}
        view={view}
        teamId={entrant.teamId}
        entries={entries}
        counted={counted}
        finished={finished}
        place={places.get(entrant.teamId)}
        // A finished competition says where a team ended, not that it once went on.
        end={finished && end?.ends === "through" ? undefined : end}
        {...own}
      />
    )
  }
  // The order they finished in crosses the regions, so each card then names its own where its note does not.
  const ranked = places.size > 0
  const ownRegion = (entrant: Entrant) =>
    regions.size > 1 && entrant.via && !entrant.note?.includes(entrant.via) ? regionName(entrant.via, true) : undefined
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
      {regions.size > 1 && !ranked ? (
        [...regions].map(([via, members]) => {
          const circuit = circuitOfRegion(names.data?.items, via)
          const count = text(`${members.length} đội`, `${members.length} teams`)
          const source = sharedSource(members, view)
          return (
            <RegionRow
              key={via}
              id={view.id}
              title={regionName(via)}
              note={
                source ? (
                  <>
                    <QualificationName competition={source} />
                    <MetaCount value={count} />
                  </>
                ) : circuit && circuit.name !== via ? (
                  <>
                    {circuit.name}
                    <MetaCount value={count} />
                  </>
                ) : (
                  count
                )
              }
              toc={via}
              teams={members.map(({ teamId }) => ({
                ...teams[teamId],
                name: teams[teamId]?.name || text("Đội chưa có thông tin", "No team information yet"),
                id: teamId,
              }))}
            >
              {members.map((entrant) => squad(entrant, { sourceAbove: source != null }))}
            </RegionRow>
          )
        })
      ) : (
        <div className="tn-squads" ref={setList}>
          {ordered.map((entrant) => squad(entrant, { region: ownRegion(entrant), marked: compact && oneColumn }))}
        </div>
      )}
    </div>
  )
}
