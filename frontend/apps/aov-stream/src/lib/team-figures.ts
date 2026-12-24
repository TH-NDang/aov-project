import type { SideStats } from "@aov/community-contracts"
import { enoughGames, perGame, perMinute } from "./end-stats.ts"
import { middleOf, placesOf, type Place } from "./peer-places.ts"
import type { TeamRecord } from "./team-draft-model.ts"

/**
 * The figures teams are set against each other in, in the order they stand round the chart: gold ahead of the other
 * team as a game ends, kills, the share of the dragons and Dark Slayers they took, towers, and kills given away.
 */
export const TEAM_AXES = ["lead", "kills", "monsters", "towers", "given"] as const
export type TeamAxis = (typeof TEAM_AXES)[number]
/** Every figure of a team: those of the chart, and the gold it earns in a minute. */
export const TEAM_FIGURES = [...TEAM_AXES, "gold"] as const
export type TeamFigure = (typeof TEAM_FIGURES)[number]

/** What a figure is worked out from: a sum over some games, or out of another sum where it is a share or a pace. */
export type TeamSum = { sum: number; games: number; over: number }
export type TeamSums = Record<TeamFigure, TeamSum>

const known = (value: number | null | undefined): value is number => typeof value === "number"
const both = (own: SideStats, other: SideStats, figure: "gold" | "kills" | "dragons" | "slayers") => {
  const [mine, theirs] = [own[figure], other[figure]]
  return known(mine) && known(theirs) ? ([mine, theirs] as const) : null
}

/**
 * What the games of a team add up to. Each figure counts only the games that know it, and the figures that speak of
 * both teams, as the gold ahead and the share of the monsters, only those that know both.
 */
export function teamSums({ games }: Pick<TeamRecord, "games">): TeamSums {
  const sums = Object.fromEntries(TEAM_FIGURES.map((figure) => [figure, { sum: 0, games: 0, over: 0 }])) as TeamSums
  const add = (figure: TeamFigure, value: number, over = 0) => {
    sums[figure].sum += value
    sums[figure].games += 1
    sums[figure].over += over
  }
  for (const { game, side, other } of games) {
    const [own, theirs] = [side.stats, other?.stats]
    if (own && known(own.kills)) add("kills", own.kills)
    if (own && known(own.towers)) add("towers", own.towers)
    if (own && known(own.gold) && game.seconds) add("gold", own.gold, game.seconds)
    if (theirs && known(theirs.kills)) add("given", theirs.kills)
    if (!own || !theirs) continue
    const gold = both(own, theirs, "gold")
    if (gold) add("lead", gold[0] - gold[1])
    const [dragons, slayers] = [both(own, theirs, "dragons"), both(own, theirs, "slayers")]
    if (dragons && slayers) {
      const mine = dragons[0] + slayers[0]
      add("monsters", mine, mine + dragons[1] + slayers[1])
    }
  }
  return sums
}

/** A figure of a team as it is shown, or null while no game knows it. */
export function teamValue(sums: TeamSums, figure: TeamFigure): number | null {
  const { sum, games, over } = sums[figure]
  if (figure === "gold") return perMinute(sum, over)
  if (figure === "monsters") return over ? sum / over : null
  return perGame(sum, games)
}

/** A team among the others in the games counted: its sums, and its place in each figure told in enough of its games. */
export type TeamMember = { teamId: string; games: number; sums: TeamSums; places: Record<TeamFigure, Place | null> }
export type TeamField = { members: TeamMember[]; middle: Record<TeamFigure, number | null> }

/** Whether a lower figure is the better one. */
export const isFewer = (figure: TeamFigure) => figure === "given"

/** The teams of the games counted set against each other, in the order given. */
export function teamField(records: TeamRecord[]): TeamField {
  const least = enoughGames(records.reduce((sum, { games }) => sum + games.length, 0) / 2)
  const sums = records.map((record) => teamSums(record))
  const of = <Value>(value: (figure: TeamFigure) => Value) =>
    Object.fromEntries(TEAM_FIGURES.map((figure) => [figure, value(figure)])) as Record<TeamFigure, Value>
  const values = of((figure) => sums.map((own) => (own[figure].games >= least ? teamValue(own, figure) : null)))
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

/** Whether every figure of the chart is told of a team, among enough teams to compare. */
const LEAST_TEAMS = 6
export const isCharted = ({ members }: TeamField, member: TeamMember) =>
  members.length >= LEAST_TEAMS && TEAM_AXES.every((axis) => member.places[axis])
