import type { Lane, PlayerPeers, PlayerStanding } from "@aov/community-contracts"
import { kdaRatio, perGame, playerLines, type Scored } from "./end-stats.ts"
import type { GameFeed } from "./game-feed.ts"
import { playerLines as laneLines } from "./player-lines.ts"

type Say = (vi: string, en: string) => string

/** The numbers of a player that are set against those of the others in their lane. */
export type StandingFigure = "kills" | "deaths" | "assists" | "kda"

/** Read games a player needs, and players a lane needs, before one is set against the other; as the server counts. */
const LEAST_GAMES = 5
const LEAST_PLAYERS = 10
/** Steps of the scale, each a fifth of the players. */
export const STEPS = 5

const valueOf = (numbers: Scored, figure: StandingFigure) =>
  (figure === "kda" ? kdaRatio(numbers) : perGame(numbers[figure], numbers.scored)) ?? 0

/**
 * Where a player stands among those who mostly play their lane in some games. Lanes are kept apart since kills and
 * assists differ far more between them than between the players of one. Null while too little was read to tell.
 */
export function lanePeers({ games }: Pick<GameFeed, "games">, playerId: string): PlayerPeers | null {
  const lanes = new Map(laneLines({ games }).map((line) => [line.playerId, line.lane]))
  const lane = lanes.get(playerId)
  if (!lane) return null
  const lines = playerLines(games).filter(
    (line) => lanes.get(line.playerId) === lane && line.tally.scored >= LEAST_GAMES,
  )
  const own = lines.find((line) => line.playerId === playerId)
  if (!own || lines.length < LEAST_PLAYERS) return null
  const standing = (figure: StandingFigure): PlayerStanding => {
    const values = lines.map(({ tally }) => valueOf(tally, figure)).sort((x, y) => x - y)
    const mine = valueOf(own.tally, figure)
    return {
      below: values.filter((value) => value < mine).length,
      above: values.filter((value) => value > mine).length,
      middle: (values[Math.floor((values.length - 1) / 2)]! + values[Math.floor(values.length / 2)]!) / 2,
    }
  }
  return {
    lane,
    players: lines.length,
    kills: standing("kills"),
    deaths: standing("deaths"),
    assists: standing("assists"),
    kda: standing("kda"),
  }
}

/** The players of a lane in words: "junglers". */
export const LANE_PLAYERS: Record<Lane, readonly [string, string]> = {
  TOP: ["người đi đường Caesar", "Dark Slayer laners"],
  JUNGLE: ["người đi rừng", "junglers"],
  MID: ["người đi đường giữa", "mid laners"],
  DRAGON: ["người đi đường Rồng", "Abyssal Dragon laners"],
  SUPPORT: ["người chơi hỗ trợ", "supports"],
}
/** The players of the lane a player is set against, counted without them: "36 junglers". */
export const peersText = ({ lane, players }: Pick<PlayerPeers, "lane" | "players">, text: Say) =>
  `${players - 1} ${text(LANE_PLAYERS[lane][0], LANE_PLAYERS[lane][1])}`

/** Who those players are, and why it is them. */
export const peersTold = (peers: Pick<PlayerPeers, "lane" | "players">, text: Say) => ({
  label: text(
    `${peersText(peers, text)} khác đã có số của ít nhất ${LEAST_GAMES} ván`,
    `The ${peersText(peers, text)} with at least ${LEAST_GAMES} games read`,
  ),
  line: text("Chỉ so người cùng đường, vì mỗi đường một vai trò", "Only within a lane, as each lane has its own job"),
})

const STEP_WORDS: readonly (readonly [string, string])[] = [
  ["rất thấp", "very low"],
  ["thấp", "low"],
  ["trung bình", "average"],
  ["cao", "high"],
  ["rất cao", "very high"],
]
const DEATH_WORDS: readonly (readonly [string, string])[] = [
  ["rất nhiều", "very many"],
  ["nhiều", "many"],
  ["trung bình", "average"],
  ["ít", "few"],
  ["rất ít", "very few"],
]

/**
 * A standing as a reader takes it in: `step` out of `STEPS`, the higher the better, so few deaths stand high; its
 * `word`; `share`, the percentage of the others the player does better than; and `label` with how many those are.
 */
export function standingTold(peers: PlayerPeers, figure: StandingFigure, text: Say) {
  const fewer = figure === "deaths"
  const beaten = fewer ? peers[figure].above : peers[figure].below
  const others = peers.players - 1
  const step = Math.min(STEPS, Math.floor((beaten * STEPS) / others) + 1)
  const [vi, en] = (fewer ? DEATH_WORDS : STEP_WORDS)[step - 1]!
  const [viPlayers, enPlayers] = LANE_PLAYERS[peers.lane]
  return {
    step,
    word: text(vi, en),
    // A share just under the next step is not rounded up into it.
    share: Math.min(Math.round((beaten * 100) / others), step === STEPS ? 100 : (step * 100) / STEPS - 1),
    label: fewer
      ? text(
          `Chết ít hơn ${beaten} trong ${others} ${viPlayers} khác`,
          `Fewer deaths than ${beaten} of the ${others} other ${enPlayers}`,
        )
      : text(
          `Cao hơn ${beaten} trong ${others} ${viPlayers} khác`,
          `Higher than ${beaten} of the ${others} other ${enPlayers}`,
        ),
  }
}
