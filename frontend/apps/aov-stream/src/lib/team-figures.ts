import { enoughGames, perGame, perMinute } from "./end-stats.ts"
import { middleOf, placesOf, type Place } from "./peer-places.ts"
import type { TeamRecord } from "./team-draft-model.ts"

/**
 * The figures teams are set against each other in, in the order broadcasts draw them round their chart: the games won,
 * those won on the red side, dragons, Dark Slayers, how long a game lasts, gold ahead of the other team as a game ends,
 * towers, and the games won on the blue side. Broadcasts have the Infinite Slayer where the gold stands: it comes out in
 * so few games that nearly every team would have none (ADR-081).
 */
export const TEAM_AXES = ["won", "red", "dragons", "slayers", "length", "lead", "towers", "blue"] as const
export type TeamAxis = (typeof TEAM_AXES)[number]
/** Every figure of a team: those of the chart, the gold it earns in a minute, its kills and those it gives away. */
export const TEAM_FIGURES = [...TEAM_AXES, "gold", "kills", "given"] as const
export type TeamFigure = (typeof TEAM_FIGURES)[number]

/** What a figure is worked out from: a sum over some games, or over the seconds of those games where it is a pace. */
export type TeamSum = { sum: number; games: number; over: number }
export type TeamSums = Record<TeamFigure, TeamSum>

const known = (value: number | null | undefined): value is number => typeof value === "number"

/** What the games of a team add up to. Each figure counts only the games that know it, the gold ahead those of both teams. */
export function teamSums({ games }: Pick<TeamRecord, "games">): TeamSums {
  const sums = Object.fromEntries(TEAM_FIGURES.map((figure) => [figure, { sum: 0, games: 0, over: 0 }])) as TeamSums
  const add = (figure: TeamFigure, value: number, over = 0) => {
    sums[figure].sum += value
    sums[figure].games += 1
    sums[figure].over += over
  }
  for (const { game, side, other, won } of games) {
    const [own, theirs] = [side.stats, other?.stats]
    if (won != null) for (const figure of ["won", side.side === "BLUE" ? "blue" : "red"] as const) add(figure, +won)
    if (game.seconds) add("length", game.seconds)
    for (const figure of ["kills", "towers", "dragons", "slayers"] as const) {
      const value = own?.[figure]
      if (known(value)) add(figure, value)
    }
    if (known(own?.gold) && game.seconds) add("gold", own.gold, game.seconds)
    if (known(theirs?.kills)) add("given", theirs.kills)
    if (known(own?.gold) && known(theirs?.gold)) add("lead", own.gold - theirs.gold)
  }
  return sums
}

/** A figure of a team as it is shown, or null while no game knows it. */
export function teamValue(sums: TeamSums, figure: TeamFigure): number | null {
  const { sum, games, over } = sums[figure]
  return figure === "gold" ? perMinute(sum, over) : perGame(sum, games)
}

/** A team among the others in the games counted: its sums, and its place in each figure told in enough of its games. */
export type TeamMember = { teamId: string; games: number; sums: TeamSums; places: Record<TeamFigure, Place | null> }
export type TeamField = { members: TeamMember[]; middle: Record<TeamFigure, number | null> }

/** Whether a lower figure is the better one. */
export const isFewer = (figure: TeamFigure) => figure === "given"

/** Whether a figure only tells how a team plays: a long game is no better than a short one. */
export const isNeutral = (figure: TeamFigure) => figure === "length"

/** Whether a figure counts only the games on one side of the map. */
export const isOfSide = (figure: TeamFigure) => figure === "blue" || figure === "red"

/**
 * The teams of the games counted set against each other, in the order given. A team needs `floor` games at least before
 * a figure is told of it, and half of them on a side for what it won there.
 */
export function teamField(records: TeamRecord[], floor = 1): TeamField {
  const whole = Math.max(floor, enoughGames(records.reduce((sum, { games }) => sum + games.length, 0) / 2))
  const leastOf = (figure: TeamFigure) => (isOfSide(figure) ? Math.ceil(whole / 2) : whole)
  const sums = records.map((record) => teamSums(record))
  const of = <Value>(value: (figure: TeamFigure) => Value) =>
    Object.fromEntries(TEAM_FIGURES.map((figure) => [figure, value(figure)])) as Record<TeamFigure, Value>
  const values = of((figure) =>
    sums.map((own) => (own[figure].games >= leastOf(figure) ? teamValue(own, figure) : null)),
  )
  const places = of((figure) => placesOf(values[figure], isFewer(figure)))
  return {
    members: records.map(({ teamId, games }, index) => ({
      teamId,
      games: games.length,
      sums: sums[index]!,
      places: of((figure) => places[figure][index] ?? null),
    })),
    middle: of((figure) => middleOf(values[figure])),
  }
}

/** The members in the order of a figure, the best first; those it is not told of stay behind in the order they had. */
export const byTeamFigure = (members: TeamMember[], figure: TeamFigure) =>
  [...members].sort((x, y) => (x.places[figure]?.rank ?? Infinity) - (y.places[figure]?.rank ?? Infinity) || 0)

/**
 * Whether a team has a shape among enough teams to compare. A team that hardly played on one side keeps its shape
 * without that corner.
 */
const LEAST_TEAMS = 6
export const isCharted = ({ members }: TeamField, { places }: TeamMember) =>
  members.length >= LEAST_TEAMS &&
  !!(places.blue || places.red) &&
  TEAM_AXES.every((axis) => isOfSide(axis) || places[axis])

/** How far out a team stands on each axis of the chart, from 1 to 10. */
export const teamShape = ({ places }: Pick<TeamMember, "places">) =>
  TEAM_AXES.map((axis) => places[axis]?.level ?? null)
