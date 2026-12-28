import type { PlannedMatch } from "@aov/community-contracts"
import { matchResult } from "@aov/community-contracts/bracket-results"
import { finalMatchKey } from "@aov/community-contracts/match-honours"
import type { Workspace } from "./parts"

type Matches = Pick<Workspace, "plan" | "resolved">

/** The series that records a match of the plan. */
export const seriesOfMatch = ({ resolved }: Pick<Matches, "resolved">, match: PlannedMatch) =>
  resolved.get(match.key)?.seriesId || match.seriesId

/** The final of the competition as the plan stands now; null while it has none. */
export const finalKeyOf = ({ plan, resolved }: Matches) =>
  finalMatchKey(plan, (match) => matchResult(match, resolved.get(match.key)))

/** The games of the competition's final. */
export function finalGames(ws: Matches & Pick<Workspace, "games">) {
  const key = finalKeyOf(ws)
  const final = key ? ws.plan.matches.find((match) => match.key === key) : undefined
  const seriesId = final && seriesOfMatch(ws, final)
  return seriesId ? (ws.games ?? []).filter((game) => game.content.seriesId === seriesId) : []
}
