import { statsHref } from "./statistics-routes.ts"
import { TEAM_FIGURES, type TeamFigure } from "./team-figures.ts"

/** The orders of the list of every team, the gold ahead first: the figure that tells most of who wins. */
export const TEAMS_ORDERS: TeamFigure[] = ["lead", "gold", "kills", "given", "towers", "monsters"]

/** The order an address asks for, the first there is where it names none. */
export const readTeamsOrder = (params: URLSearchParams): TeamFigure =>
  TEAM_FIGURES.find((figure) => figure === params.get("by")) ?? TEAMS_ORDERS[0]!

/** The address of the list of every team in an order, in the period counted. */
export function teamsHref(competitionId: string, by: TeamFigure, scope?: string | null) {
  const base = statsHref(competitionId, { part: "clubs", scope })
  return by === TEAMS_ORDERS[0] ? base : `${base}&by=${by}`
}
