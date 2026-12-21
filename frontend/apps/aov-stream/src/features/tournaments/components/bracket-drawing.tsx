import type { BracketLayout, BracketLink, BracketNode } from "../../../lib/bracket-model"
import { teamJourney } from "../../../lib/bracket-journey"
import { matchWinner } from "../../../lib/competition-model"
import { playDay } from "../../../lib/match-days"
import type { TablePlace } from "../../../lib/place-zones"

/** The measures of the drawing in pixels; the width of a card follows the room there is, so it lives in the sheet. */
export const TOP = 24
export const CARD = 94
const ROW = CARD + 18
export const HEAD = 46
export const LANE = 34
export const GAP = 36

/**
 * The top edge of a card. Where the bracket has two lanes each starts under its name, the lower one lower by the room
 * the name and its headings take; the final stands between the two.
 */
export function topOf(node: Pick<BracketNode, "lane" | "row">, laned: boolean) {
  const lane = !laned
    ? 0
    : node.lane === "lower"
      ? 2 * LANE + HEAD
      : node.lane === "final"
        ? LANE + (LANE + HEAD) / 2
        : LANE
  return HEAD + node.row * ROW + lane + (node.lane === "place" ? HEAD : 0)
}

export const left = (column: number) => `calc(${column} * (var(--bracket-card) + ${GAP}px))`

/**
 * One heading per round: over the first card of its column, or over the final wherever it stands; with the best-of
 * counts of its matches and the days they are played in the reader's zone, as the organizer's sheet heads a round.
 */
export function headings(layout: BracketLayout, laned: boolean, timeZone: string) {
  const found = new Map<string, { node: BracketNode; top: number; bestOf: Set<number>; days: Set<string> }>()
  for (const node of layout.nodes) {
    const key = `${node.lane}:${node.column}`
    const alone = node.lane === "final" || node.lane === "place"
    const start = layout.lanes.find((lane) => lane.key === node.lane)?.row ?? node.row
    const top = topOf(alone ? node : { ...node, row: start }, laned) - HEAD
    const known = found.get(key) ?? { node, top, bestOf: new Set<number>(), days: new Set<string>() }
    known.top = Math.min(known.top, top)
    known.bestOf.add(node.entry.match.bestOf)
    const day = playDay(node.entry, timeZone)
    if (day) known.days.add(day)
    found.set(key, known)
  }
  return [...found]
}

/** The way from a match to the one its winner plays next: a straight run, then a turn in the gap before it. */
export function Connector({ link, laned, onWay }: { link: BracketLink; laned: boolean; onWay?: boolean }) {
  // A connector leaves the middle of the teams' rows and arrives level with the row of its side.
  const from = topOf(link.from, laned) + TOP + (CARD - TOP) / 2
  const to = topOf(link.to, laned) + TOP + ((CARD - TOP) / 4) * (link.side === "a" ? 1 : 3)
  const top = Math.min(from, to)
  const height = Math.abs(to - from)
  const turn = GAP / 2
  // A match decided sends its winner on: that way is drawn in the colour of a win.
  const won = link.from.winner != null || undefined
  // A followed team's way is drawn under the bracket's lines, along this one: it steps aside so the way reads whole.
  const way = onWay || undefined
  return (
    <>
      {link.to.column - link.from.column > 1 && (
        <span
          data-won={won}
          data-way={way}
          className="tn-link-run"
          style={{
            top: from,
            left: `calc(${left(link.from.column)} + var(--bracket-card))`,
            width: `calc(${link.to.column - link.from.column - 1} * (var(--bracket-card) + ${GAP}px))`,
          }}
        />
      )}
      <svg
        className="tn-link"
        data-won={won}
        data-way={way}
        width={GAP}
        height={height + 2}
        style={{ top: top - 1, left: `calc(${left(link.to.column)} - ${GAP}px)` }}
        aria-hidden="true"
      >
        <path d={`M0 ${from - top + 1}H${turn}V${to - top + 1}H${GAP}`} />
      </svg>
    </>
  )
}

/** Whether a bracket has a lower lane, which the headings and the cards make room for. */
export const laned_ = (layout: BracketLayout) => layout.lanes.some((lane) => lane.key === "lower")

/** The first column with a match still to be decided; a bracket that is over starts at its first round. */
export function currentColumn(layout: BracketLayout) {
  const open = layout.nodes.filter((node) => matchWinner(node.entry) == null)
  return open.length && open.length < layout.nodes.length ? Math.min(...open.map((node) => node.column)) : 0
}

/** For each match the teams that play their first one in it, with the place they brought from the table before. */
export function firstPlaces(layout: BracketLayout, teams: string[], places: Map<string, TablePlace>) {
  const first = new Map<BracketNode, Map<string, TablePlace>>()
  for (const team of teams) {
    const place = places.get(team)
    const node = place && teamJourney(layout, team)[0]?.node
    if (node) first.set(node, new Map([...(first.get(node) ?? []), [team, place]]))
  }
  return first
}
