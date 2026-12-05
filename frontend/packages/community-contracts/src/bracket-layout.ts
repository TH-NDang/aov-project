import type { PlannedMatch } from "./competition"
import {
  readBracket,
  type BracketLane,
  type BracketMatch,
  type BracketReading,
  type BracketResult,
  type BracketRound,
} from "./bracket-results.ts"

type Side = "a" | "b"

/** A match of a bracket as it is drawn: what the app holds of it, its lane, the column of its round and its row. */
export type BracketNode<Entry> = {
  entry: Entry
  match: PlannedMatch
  lane: BracketLane
  column: number
  /**
   * The column of its round in the order the rounds are played. The lower lane is drawn from the first column, so a
   * match there may stand a column before the one its round is played in; numbers and a team's way go by this one.
   */
  played: number
  /** Where the middle of the card stands, in cards from the top of the bracket. */
  row: number
  round: BracketRound
  /** Who won it, once it is decided. */
  winner: string | null
}

/** The winner of `from` goes on to `to`, on its side `side`. */
export type BracketLink<Entry> = { from: BracketNode<Entry>; to: BracketNode<Entry>; side: Side }

export type BracketLayout<Entry> = {
  nodes: BracketNode<Entry>[]
  links: BracketLink<Entry>[]
  columns: number
  rows: number
  /** The first row of each lane. */
  lanes: { key: BracketLane; row: number }[]
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/**
 * Where every match of an elimination stage stands: its lane, the column of its round and its row, so that a match
 * stands level with the middle of the matches that feed it. A match for a place stands under the final. Stream and Admin
 * both draw their brackets from it, each saying for itself who won a match, so a match stands in the same place in both.
 */
export function bracketGrid<Entry>(
  entries: Entry[],
  result: (entry: Entry) => BracketResult,
  reading?: BracketReading,
): BracketLayout<Entry> {
  type Item = BracketMatch<BracketResult & { entry: Entry }>
  const { matches } = readBracket(
    entries.map((entry) => ({ ...result(entry), entry })),
    reading,
  )
  const byKey = new Map(matches.map((item) => [item.match.key, item]))
  const feeders = (item: Item) =>
    (["a", "b"] as const).flatMap((side) => {
      const source = item[side]
      return source ? [{ item: byKey.get(source.key)!, type: source.type, side }] : []
    })

  const columns = new Map(matches.map((item) => [item, item.column]))
  // A lower lane that flows into one match counts its rounds back from that match, so a match fed from a short way
  // may stand in an earlier column than its round. Each match moves to the column of its round, counted back from the
  // match that ends the lane, so that a column holds one round and its heading names every match under it.
  const lower = matches.filter((item) => item.lane === "lower")
  const laneEnds = lower.filter((item) => byKey.get(item.winnerTo ?? "")?.lane !== "lower")
  if (laneEnds.length === 1) {
    const [end] = laneEnds as [Item]
    for (const item of lower) columns.set(item, end.column - (end.round.order - item.round.order))
  }
  const played = new Map(columns)
  // A lower lane is fed by the losers of the upper lane's first round, so it would start a column after it and leave
  // that column empty under the upper lane. It is drawn from the first column instead, and what it leads to follows.
  const upperStart = Math.min(...matches.filter((item) => item.lane === "upper").map((item) => columns.get(item)!))
  const lowerStart = Math.min(...lower.map((item) => columns.get(item)!))
  if (lower.length && lowerStart > upperStart) {
    for (const item of lower) columns.set(item, columns.get(item)! - (lowerStart - upperStart))
    const finals = matches.filter((item) => item.lane === "final").sort((x, y) => played.get(x)! - played.get(y)!)
    for (const item of finals) {
      const before = feeders(item).map((feeder) => columns.get(feeder.item)!)
      if (before.length) columns.set(item, Math.max(...before) + 1)
    }
  }
  const rows = new Map<Item, number>()
  const headings: BracketLayout<Entry>["lanes"] = []
  let next = 0
  const place = (item: Item): number => {
    const known = rows.get(item)
    if (known != null) return known
    rows.set(item, 0)
    const inside = feeders(item)
      .filter((feeder) => feeder.type === "WINNER" && feeder.item.lane === item.lane)
      .map((feeder) => place(feeder.item))
    const row = inside.length ? mean(inside) : next++
    rows.set(item, row)
    return row
  }
  for (const lane of ["upper", "rounds", "lower"] as const) {
    const own = matches.filter((item) => item.lane === lane)
    if (!own.length) continue
    headings.push({ key: lane, row: next })
    // The match that ends the lane places its whole tree first.
    const ends = own.filter((item) => byKey.get(item.winnerTo ?? "")?.lane !== lane)
    for (const item of [...ends.sort((x, y) => y.column - x.column), ...own]) place(item)
  }
  for (const item of matches.filter(({ lane }) => lane === "final")) {
    const sources = feeders(item).map((feeder) => rows.get(feeder.item) ?? 0)
    rows.set(item, sources.length ? mean(sources) : 0)
    headings.push({ key: "final", row: rows.get(item)! })
  }
  const lastColumn = Math.max(0, ...columns.values())
  const lastPlayed = Math.max(0, ...played.values())
  for (const item of matches.filter(({ lane }) => lane === "place")) {
    const above = matches.filter((other) => columns.get(other) === lastColumn && rows.has(other))
    const row = Math.max(-1, ...above.map((other) => rows.get(other)!)) + 1
    columns.set(item, lastColumn)
    played.set(item, lastPlayed)
    rows.set(item, row)
    next = Math.max(next, row + 1)
  }

  const nodeOf = new Map(
    matches.map((item): [Item, BracketNode<Entry>] => {
      const { entry, match, lane, round, winner } = item
      const column = columns.get(item)!
      return [item, { entry, match, lane, column, played: played.get(item)!, row: rows.get(item)!, round, winner }]
    }),
  )
  const links = matches.flatMap((item) =>
    feeders(item).flatMap((feeder): BracketLink<Entry>[] =>
      feeder.type === "WINNER" && feeder.item.column < item.column
        ? [{ from: nodeOf.get(feeder.item)!, to: nodeOf.get(item)!, side: feeder.side }]
        : [],
    ),
  )
  return { nodes: [...nodeOf.values()], links, columns: lastColumn + 1, rows: Math.max(1, next), lanes: headings }
}

/**
 * Every round of the plan as a column of its own, from the top, for a stage where no match leads to another, as in a
 * Swiss stage: who meets whom there follows from the records of the teams, not from a match before.
 */
export function roundsGrid<Entry>(entries: Entry[], result: (entry: Entry) => BracketResult): BracketLayout<Entry> {
  const read = entries.map((entry) => ({ ...result(entry), entry }))
  const numbers = [...new Set(read.map(({ match }) => match.round))].sort((x, y) => x - y)
  const rounds = numbers.map((round) => read.filter(({ match }) => match.round === round))
  const nodes = rounds.flatMap((own, column) =>
    own.map(({ entry, match, winner }, row): BracketNode<Entry> => ({
      entry,
      match,
      winner,
      lane: "rounds",
      column,
      played: column,
      row,
      // No round of it closes anything, so none is called or drawn as a semifinal or a final.
      round: { lane: "rounds", order: column + 1, left: Infinity, matches: own.length },
    })),
  )
  const rows = Math.max(1, ...rounds.map((own) => own.length))
  return { nodes, links: [], columns: rounds.length, rows, lanes: [{ key: "rounds", row: 0 }] }
}

export type RoundWeight = "final" | "closing" | "semi"

/**
 * How close a round is to the title: the final itself, the match that closes a lane, the semifinals of either kind, or
 * null for the rounds before them.
 */
export function roundWeight({ lane, left, matches }: BracketRound): RoundWeight | null {
  if (lane === "final" || (lane === "rounds" && left === 0 && matches === 1)) return "final"
  if ((lane === "upper" || lane === "lower") && left === 0 && matches === 1) return "closing"
  if (left === 1 && (lane === "lower" ? matches === 1 : lane !== "place" && matches === 2)) return "semi"
  return null
}

/** Which lane's matches a column numbers first: the lower bracket's are fed by the same round as the upper's beside them. */
const LANE_ORDER: Record<BracketLane, number> = { rounds: 1, lower: 0, upper: 1, place: 2, final: 3 }

const startOf = ({ match }: { match: PlannedMatch }) => {
  const at = Date.parse(match.scheduledAt ?? "")
  return Number.isNaN(at) ? Number.POSITIVE_INFINITY : at
}

/**
 * The numbers organizers print on the matches of a bracket, M1 on: round by round as they are played, in each column
 * in the order they are played, and where that is not known the lower bracket's before the upper's, each lane top to bottom; the final
 * last. A bracket of fewer than three matches has none.
 */
export function matchNumbers<Entry>(layout: Pick<BracketLayout<Entry>, "nodes">): Map<string, number> {
  if (layout.nodes.length < 3) return new Map()
  const order = [...layout.nodes].sort(
    (x, y) =>
      x.played - y.played || startOf(x) - startOf(y) || LANE_ORDER[x.lane] - LANE_ORDER[y.lane] || x.row - y.row,
  )
  return new Map(order.map((node, index) => [node.match.key, index + 1]))
}

/**
 * The team a bracket crowns: the winner of its one final, where the stage ends in one; null while it is still to be
 * played, and for a stage that sends several teams on.
 */
export function bracketChampion<Entry>(layout: Pick<BracketLayout<Entry>, "nodes">) {
  const finals = layout.nodes.filter((node) => roundWeight(node.round) === "final")
  if (finals.length !== 1) return undefined
  return { node: finals[0]!, team: finals[0]!.winner }
}
