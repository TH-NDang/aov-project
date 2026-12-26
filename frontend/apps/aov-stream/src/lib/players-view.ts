import type { Lane } from "@aov/community-contracts"
import { PLAYER_ORDERS, sortPlayers, type PlayerLine, type PlayerOrder } from "./end-stats.ts"
import type { LaneMember } from "./lane-field.ts"
import { statsHref } from "./statistics-routes.ts"
import { LANES } from "./tournament-model.ts"

/** What the list of every player is ordered by: their score against their lane, or one of their figures. */
export type PlayersOrder = "score" | PlayerOrder
/** The orders a list has: by score only where some of its players have one. */
export const playersOrders = (scored: boolean): PlayersOrder[] => (scored ? ["score", ...PLAYER_ORDERS] : PLAYER_ORDERS)

/** How the players of a competition are looked at: what orders them and the lane they play. */
export type PlayersView = { by: PlayersOrder; lane: Lane | null }

/** The view an address asks for; the first order there is where it names none. */
export function readPlayersView(params: URLSearchParams, scored: boolean): PlayersView {
  const orders = playersOrders(scored)
  return {
    by: orders.find((order) => order === params.get("by")) ?? orders[0]!,
    lane: LANES.find((lane) => lane === params.get("lane")) ?? null,
  }
}

/** The address of the list of every player as `view` has it, in the period counted. */
export function playersHref(competitionId: string, { by, lane }: PlayersView, scored: boolean, scope?: string | null) {
  const [path, query] = statsHref(competitionId, { part: "players", scope }).split("?")
  const params = new URLSearchParams(query)
  if (by !== playersOrders(scored)[0]) params.set("by", by)
  if (lane) params.set("lane", lane)
  return `${path}?${params}`
}

/** The lines in the order asked for; by score, the players without one come after the others, by their KDA. */
export function orderPlayers(
  lines: PlayerLine[],
  by: PlayersOrder,
  least: number,
  scores: ReadonlyMap<string, LaneMember>,
): PlayerLine[] {
  if (by !== "score") return sortPlayers(lines, by, least)
  const score = ({ playerId }: PlayerLine) => scores.get(playerId)?.score.value ?? 0
  return sortPlayers(lines, "kda", least).sort((x, y) => score(y) - score(x))
}
