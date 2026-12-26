import type { Lane } from "@aov/community-contracts"
import { enoughGames, killShare, perGame, perMinute, playerLines, type EndTally } from "./end-stats.ts"
import { feedScope, type FeedPeriod, type GameFeed } from "./game-feed.ts"
import { LEVELS, middleOf, placesOf, type Place } from "./peer-places.ts"
import { playerLines as laneLines } from "./player-lines.ts"
import { LANES } from "./tournament-model.ts"

/**
 * The figures a player is set against the others of their lane in, in the order they stand round the chart: kills a
 * game, damage dealt a minute, the share of the team's kills they took part in, deaths a game, damage taken a minute.
 */
export const PLAYER_AXES = ["kills", "dealt", "involved", "deaths", "taken"] as const
export type PlayerAxis = (typeof PLAYER_AXES)[number]
/**
 * The axes the score is the average of. Damage taken is only shown: the losing side takes more of it, so counting it
 * would reward losing (ADR-081).
 */
export const SCORED_AXES = ["kills", "dealt", "involved", "deaths"] as const satisfies PlayerAxis[]
export const isScored = (axis: PlayerAxis) => axis !== "taken"

/** Games read a player needs however short the competition, and players a lane needs, before one is set against them. */
const LEAST_GAMES = 3
const LEAST_PLAYERS = 6

/** One player among those of their lane, with the average of their scored places from 1 to 10 and its rank. */
export type LaneMember = {
  playerId: string
  teamId: string | null
  tally: EndTally
  places: Record<PlayerAxis, Place | null>
  score: Place
}
/** The players of one lane, the highest score first, and the figure in the middle of each axis. */
export type LaneField = {
  lane: Lane
  members: LaneMember[]
  middle: Record<PlayerAxis | "score", number | null>
}

export function axisValue(tally: EndTally, axis: PlayerAxis): number | null {
  switch (axis) {
    case "kills":
      return perGame(tally.kills, tally.scored)
    case "dealt":
      return perMinute(tally.dealtTimed, tally.dealtSeconds)
    case "involved":
      return killShare(tally)
    case "deaths":
      return perGame(tally.deaths, tally.scored)
    case "taken":
      return perMinute(tally.takenTimed, tally.takenSeconds)
  }
}

/** Games with end of game numbers a player needs to be scored among the others of a competition of `games` games. */
export const gamesToScore = (games: number) => Math.max(LEAST_GAMES, enoughGames(games))

/**
 * The players of each lane set against each other in the games counted, for the lanes with enough players to compare.
 * Lanes are kept apart, since a support kills far less than a jungler whoever plays it.
 */
export function laneFields({ games }: Pick<GameFeed, "games">): LaneField[] {
  const least = gamesToScore(games.length)
  const lanes = new Map(laneLines({ games }).map((line) => [line.playerId, line.lane]))
  const lines = playerLines(games).filter(
    ({ tally }) =>
      tally.scored >= least && tally.dealtGames >= least && SCORED_AXES.every((axis) => axisValue(tally, axis) != null),
  )
  return LANES.flatMap((lane) => {
    const own = lines.filter((line) => lanes.get(line.playerId) === lane)
    if (own.length < LEAST_PLAYERS) return []
    const values = (axis: PlayerAxis) => own.map(({ tally }) => axisValue(tally, axis))
    const byAxis = record((axis) => placesOf(values(axis), axis === "deaths"))
    const scores = own.map(
      (_, index) => SCORED_AXES.reduce((sum, axis) => sum + byAxis[axis][index]!.level, 0) / SCORED_AXES.length,
    )
    const places = placesOf(scores)
    const members = own
      .map(({ playerId, teamId, tally }, index) => ({
        playerId,
        teamId,
        tally,
        places: record((axis) => byAxis[axis][index] ?? null),
        score: places[index]!,
      }))
      .sort((x, y) => y.score.value - x.score.value || y.tally.games - x.tally.games)
    return [{ lane, members, middle: { ...record((axis) => middleOf(values(axis))), score: middleOf(scores) } }]
  })
}

/** The stages of a competition of several whose players are scored in every lane, each counted alone. */
export function scoredStages(feed: GameFeed): FeedPeriod[] {
  const stages = feed.periods.filter(({ patch }) => !patch)
  if (stages.length < 2) return []
  return stages.filter(({ key }) => laneFields(feedScope(feed, key).feed).length === LANES.length)
}

const record = <Value>(of: (axis: PlayerAxis) => Value) =>
  Object.fromEntries(PLAYER_AXES.map((axis) => [axis, of(axis)])) as Record<PlayerAxis, Value>

/** Every player with a score, by id. */
export const laneScores = (fields: LaneField[]) =>
  new Map(fields.flatMap(({ members }) => members.map((member) => [member.playerId, member] as const)))

/** How far out a player stands on each axis of the chart, from 1 to 10. */
export const shapeOf = ({ places }: Pick<LaneMember, "places">) =>
  PLAYER_AXES.map((axis) => places[axis]?.level ?? null)

/** The field a player stands in and their place in it; null where too little was read of them or of their lane. */
export function standingOf(fields: LaneField[], playerId: string): { field: LaneField; member: LaneMember } | null {
  for (const field of fields) {
    const member = field.members.find((item) => item.playerId === playerId)
    if (member) return { field, member }
  }
  return null
}

/** Within the first fifth of the lane an axis is one a player stands out in, within the last one they fall short in. */
const FIFTH = (LEVELS.most - LEVELS.least) / 5
export function standoutAxes({ places }: Pick<LaneMember, "places">): { strong: PlayerAxis[]; weak: PlayerAxis[] } {
  const level = (axis: PlayerAxis) => places[axis]?.level ?? 0
  const order = [...SCORED_AXES].sort((x, y) => level(y) - level(x))
  return {
    strong: order.filter((axis) => level(axis) >= LEVELS.most - FIFTH),
    weak: order.filter((axis) => level(axis) <= LEVELS.least + FIFTH).reverse(),
  }
}
