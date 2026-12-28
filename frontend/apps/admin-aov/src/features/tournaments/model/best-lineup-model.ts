import type { GameContent, Lane, TournamentAward, TournamentContent } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { LANE_ORDER } from "@/lib/lanes"
import type { LinkedName } from "./final-table-model"

/** The title the best line-up of a tournament is written under, one line a player. */
export const BEST_LINEUP_TITLE = "Đội hình tiêu biểu"

/** Titles of a best line-up, folded, but for those of one week. */
const LINEUP_TITLE = /\b(?:line ?-?up|team of|all ?-?star|doi hinh)\b/
const WEEKLY_TITLE = /\b(?:week|tuan)\b/

/** Whether the awards already name a best line-up of the whole tournament. */
export const namesBestLineup = (awards: readonly TournamentAward[]) =>
  awards.some(({ title }) => {
    const folded = foldSearchText(title)
    return LINEUP_TITLE.test(folded) && !WEEKLY_TITLE.test(folded)
  })

/** The team the final table places first; null while no team, or more than one, stands there. */
export function championTeam(placements: TournamentContent["placements"]): LinkedName | null {
  const first = (placements ?? []).filter((line) => line.place.trim() === "1")
  const [line] = first
  return first.length === 1 && line?.teamId ? { id: line.teamId, name: line.teamName } : null
}

export type LineupSeat = {
  lane: Lane
  playerId: string
  /** Games the player played for the team on this lane. */
  games: number
}

/**
 * The five a team played these games with, such as those of a final: on every lane the player with the most games there,
 * each player once. The games tell it rather than the roster, whose starter of a lane may have sat out or changed lanes.
 * Null while a lane has nobody.
 */
export function playedFive(games: readonly Pick<GameContent, "sides">[], teamId: string): LineupSeat[] | null {
  const played = new Map<string, LineupSeat>()
  for (const { sides } of games)
    for (const side of sides)
      if (side.teamId === teamId)
        for (const { lane, playerId } of side.participants) {
          if (!playerId) continue
          const key = `${lane} ${playerId}`
          const seat = played.get(key) ?? { lane, playerId, games: 0 }
          played.set(key, { ...seat, games: seat.games + 1 })
        }
  const five = new Map<Lane, LineupSeat>()
  const taken = new Set<string>()
  for (const seat of [...played.values()].sort((a, b) => b.games - a.games)) {
    if (five.has(seat.lane) || taken.has(seat.playerId)) continue
    five.set(seat.lane, seat)
    taken.add(seat.playerId)
  }
  const seats = LANE_ORDER.flatMap((lane) => five.get(lane) ?? [])
  return seats.length === LANE_ORDER.length ? seats : null
}

type FinalGame = Pick<GameContent, "sides" | "mvpPlayerId">

/** What a player did in the games of a final. */
export type FinalFigures = {
  playerId: string
  /** Games they were named MVP of. */
  mvps: number
  /** Kills and assists for each death; null while no game of theirs has them recorded. */
  kda: number | null
}

/** A lane of the final on which the other finalist's player did better than the champion's. */
export type StrongerRival = { lane: Lane; teamId: string; champion: FinalFigures; rival: FinalFigures }

function finalFigures(games: readonly FinalGame[], playerId: string): FinalFigures {
  const lines = games.flatMap(({ sides }) =>
    sides.flatMap(({ participants }) =>
      participants.flatMap((seat) => (seat.playerId === playerId ? [seat.stats] : [])),
    ),
  )
  let known = 0
  let gained = 0
  let deaths = 0
  for (const line of lines) {
    if (line?.kills == null || line.deaths == null || line.assists == null) continue
    known += 1
    gained += line.kills + line.assists
    deaths += line.deaths
  }
  return {
    playerId,
    mvps: games.filter((game) => game.mvpPlayerId === playerId).length,
    kda: known ? gained / Math.max(1, deaths) : null,
  }
}

/**
 * The lanes on which the runner-up's player outdid the champion's in the games of the final: named MVP of more games,
 * and with the better KDA where both are recorded. In the finals since 2023 a best line-up took a player of the
 * runner-up on about one lane in fourteen, so these are lanes to look at, not an answer.
 */
export function strongerRivals(games: readonly FinalGame[], championId: string): StrongerRival[] {
  const teamId = games.flatMap(({ sides }) => sides).find((side) => side.teamId && side.teamId !== championId)?.teamId
  const champions = playedFive(games, championId)
  const rivals = teamId ? playedFive(games, teamId) : null
  if (!teamId || !champions || !rivals) return []
  return champions.flatMap((seat, index) => {
    const champion = finalFigures(games, seat.playerId)
    const rival = finalFigures(games, rivals[index]!.playerId)
    const betterKda = champion.kda === null || rival.kda === null || rival.kda > champion.kda
    return rival.mvps > champion.mvps && betterKda ? [{ lane: seat.lane, teamId, champion, rival }] : []
  })
}

/** The awards with a line for each player of a best line-up, in lane order, after those already there. */
export const withBestLineup = (
  awards: readonly TournamentAward[],
  team: LinkedName,
  players: readonly LinkedName[],
): TournamentAward[] => [
  ...awards,
  ...players.map((player) => ({
    title: BEST_LINEUP_TITLE,
    playerId: player.id,
    recipientName: player.name,
    teamId: team.id,
    teamName: team.name,
  })),
]

/** The awards with another player in the place of one of the best line-up; the lines keep their order, which tells the lanes. */
export const withLineupPlayer = (
  awards: readonly TournamentAward[],
  playerId: string,
  team: LinkedName,
  player: LinkedName,
): TournamentAward[] =>
  awards.map((award) =>
    award.title === BEST_LINEUP_TITLE && award.playerId === playerId
      ? { ...award, playerId: player.id, recipientName: player.name, teamId: team.id, teamName: team.name }
      : award,
  )

/** Whether the best line-up of these awards has the player. */
export const lineupHas = (awards: readonly TournamentAward[], playerId: string) =>
  awards.some((award) => award.title === BEST_LINEUP_TITLE && award.playerId === playerId)
