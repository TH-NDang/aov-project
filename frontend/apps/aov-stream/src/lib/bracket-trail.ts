import type { JourneyStop } from "./bracket-journey.ts"

/** The measures the trail needs to find a card on the drawing. */
export type TrailMeasures = {
  card: number
  gap: number
  height: number
  /** Height of the line above a card's two teams. */
  head: number
  top: (stop: JourneyStop) => number
}

/** One step of a team's way between two matches, as an SVG path. */
export type TrailLeg = { key: string; d: string; fell: boolean }

/**
 * How far before the card it falls into a fall's line runs down: nearer than the turn of the ways between winners,
 * which run down the middle of the gap, so the two never lie on each other.
 */
export const FALL_RUN = 8

/** How far in from the back of a column a fall within that column runs down, behind its cards and clear of the names. */
export const FALL_BEHIND = 32

/**
 * A team's way through the bracket as one path per step. A step it won lies on the connector drawn for it: out of the
 * middle of the card, one turn in the middle of the gap, level into the row of its side. A fall to the lower bracket
 * leaves the row it lost on and runs down just before the card it falls into. That card often stands in the same column,
 * as the lower lane is drawn from the first one: there the line drops straight down behind the cards of the column,
 * showing only in the gaps between them, and never stands out past the bracket's edge.
 */
export function trailLegs(stops: JourneyStop[], { card, gap, height, head, top }: TrailMeasures): TrailLeg[] {
  const quarter = (height - head) / 4
  const row = (stop: JourneyStop) => top(stop) + head + quarter * (stop.side === "a" ? 1 : 3)
  const middle = (stop: JourneyStop) => top(stop) + head + quarter * 2
  const x = (stop: JourneyStop) => stop.node.column * (card + gap)
  return stops.slice(1).map((stop, index) => {
    const before = stops[index]!
    const key = stop.node.entry.match.key
    const to = { x: x(stop), y: row(stop) }
    if (before.outcome !== "lost") {
      const turn = to.x - gap / 2
      return { key, d: `M${x(before) + card} ${middle(before)}H${turn}V${to.y}H${to.x}`, fell: false }
    }
    if (stop.node.column <= before.node.column) {
      const through = x(before) + card - FALL_BEHIND
      return { key, d: `M${through} ${row(before)}V${to.y}`, fell: true }
    }
    const down = to.x - FALL_RUN
    return { key, d: `M${x(before) + card} ${row(before)}H${down}V${to.y}H${to.x}`, fell: true }
  })
}

/** The key of a connector between two matches, the same for the bracket's own lines and a team's way. */
export const linkKey = (from: string, to: string) => `${from}:${to}`

/**
 * The connectors a team's way lies on: one per step it won. The way is drawn under the bracket's lines, so those lines
 * step aside for it and the rest cross over it.
 */
export function wayLinks(stops: JourneyStop[]) {
  return new Set(
    stops.slice(1).flatMap((stop, index) => {
      const before = stops[index]!
      return before.outcome === "lost" ? [] : [linkKey(before.node.entry.match.key, stop.node.entry.match.key)]
    }),
  )
}
