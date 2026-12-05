import type { BracketLane } from "@aov/community-contracts/bracket-results"
import type { BracketLayout } from "./bracket-model.ts"

/** Which lane's matches a column numbers first: the lower bracket's are fed by the same round as the upper's beside them. */
const LANE_ORDER: Record<BracketLane, number> = { rounds: 1, lower: 0, upper: 1, place: 2, final: 3 }

const startOf = ({ entry }: BracketLayout["nodes"][number]) => {
  const at = Date.parse(entry.match.scheduledAt ?? "")
  return Number.isNaN(at) ? Number.POSITIVE_INFINITY : at
}

/**
 * The numbers organizers print on the matches of a bracket, M1 on: column by column, in each column in the order they
 * are played, and where that is not known the lower bracket's before the upper's, each lane top to bottom; the final
 * last. A bracket of fewer than three matches has none.
 */
export function matchNumbers(layout: BracketLayout): Map<string, number> {
  if (layout.nodes.length < 3) return new Map()
  const order = [...layout.nodes].sort(
    (x, y) =>
      x.column - y.column || startOf(x) - startOf(y) || LANE_ORDER[x.lane] - LANE_ORDER[y.lane] || x.row - y.row,
  )
  return new Map(order.map((node, index) => [node.entry.match.key, index + 1]))
}
