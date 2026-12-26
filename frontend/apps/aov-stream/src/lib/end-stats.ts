import type { PlayerStats, SideStats } from "@aov/community-contracts"
import type { FeedGame, FeedPick, FeedSide } from "./game-feed.ts"

/** Kills, deaths and assists added up over the games that know all three. */
export type Scored = { scored: number; kills: number; deaths: number; assists: number }
/** Damage added up over the games that know it, dealt and taken apart. */
export type Dealt = { dealtGames: number; damageDealt: number; takenGames: number; damageTaken: number }

/** Damage added up over the games whose length is known too, with the seconds those games lasted. */
export type Paced = { dealtTimed: number; dealtSeconds: number; takenTimed: number; takenSeconds: number }

/**
 * What some games of a player or of a hero add up to. The numbers read when a game ended count only where they were
 * read: `scored` games know kills, deaths and assists, and the kill participation is out of the `teamed` among them,
 * whose team's kills are known too. `shared` games know the damage of the whole team, which the damage share is out of.
 */
export type EndTally = Scored &
  Dealt &
  Paced & {
    games: number
    wins: number
    losses: number
    teamed: number
    involved: number
    teamKills: number
    shared: number
    damageShare: number
  }

export const emptyTally = (): EndTally => ({
  games: 0,
  wins: 0,
  losses: 0,
  scored: 0,
  kills: 0,
  deaths: 0,
  assists: 0,
  teamed: 0,
  involved: 0,
  teamKills: 0,
  dealtGames: 0,
  damageDealt: 0,
  takenGames: 0,
  damageTaken: 0,
  dealtTimed: 0,
  dealtSeconds: 0,
  takenTimed: 0,
  takenSeconds: 0,
  shared: 0,
  damageShare: 0,
})

const known = (value: number | null | undefined): value is number => typeof value === "number"

/** Whether a game has any number read when it ended. */
export const hasEndStats = (sides: { stats?: unknown; picks?: { stats?: unknown }[] }[]) =>
  sides.some((side) => side.stats != null || (side.picks ?? []).some((pick) => pick.stats != null))

/** The damage a team dealt in all, while every one of its five players' is known. */
export function teamDamage(stats: (PlayerStats | null | undefined)[]): number | null {
  if (stats.length < 5 || !stats.every((own) => known(own?.damageDealt))) return null
  return stats.reduce((sum, own) => sum + own!.damageDealt!, 0)
}

/** Adds one game of a pick to a tally. */
export function addGame(tally: EndTally, game: Pick<FeedGame, "winner" | "seconds">, side: FeedSide, pick: FeedPick) {
  tally.games += 1
  if (game.winner) tally[game.winner === side.side ? "wins" : "losses"] += 1
  const own = pick.stats
  if (!own) return
  const { kills, deaths, assists, damageDealt, damageTaken } = own
  if (known(kills) && known(deaths) && known(assists)) {
    tally.scored += 1
    tally.kills += kills
    tally.deaths += deaths
    tally.assists += assists
    const team = side.stats?.kills
    if (known(team) && team > 0) {
      tally.teamed += 1
      tally.involved += Math.min(team, kills + assists)
      tally.teamKills += team
    }
  }
  if (known(damageDealt)) {
    tally.dealtGames += 1
    tally.damageDealt += damageDealt
    if (game.seconds) {
      tally.dealtTimed += damageDealt
      tally.dealtSeconds += game.seconds
    }
    const team = teamDamage(side.picks.map((seat) => seat.stats))
    if (team) {
      tally.shared += 1
      tally.damageShare += damageDealt / team
    }
  }
  if (known(damageTaken)) {
    tally.takenGames += 1
    tally.damageTaken += damageTaken
    if (game.seconds) {
      tally.takenTimed += damageTaken
      tally.takenSeconds += game.seconds
    }
  }
}

/** Kills and assists for each death, a death or none counting as one; null while no game knows them. */
export const kdaRatio = ({ scored, kills, deaths, assists }: Scored): number | null =>
  scored ? (kills + assists) / Math.max(1, deaths) : null

/** A number for each game that knows it, or null while none does. */
export const perGame = (total: number, games: number): number | null => (games ? total / games : null)

/** A number for each minute of the seconds it was gathered in, or null while no length is known. */
export const perMinute = (total: number, seconds: number): number | null => (seconds ? (total * 60) / seconds : null)

/** How many of the team's kills a player took part in, between nothing and one; null while no game tells. */
export const killShare = ({ teamed, involved, teamKills }: EndTally): number | null =>
  teamed && teamKills ? involved / teamKills : null

/** The share of the team's damage a player dealt on average, between nothing and one; null while no game tells. */
export const damageShareOf = ({ shared, damageShare }: EndTally): number | null =>
  shared ? damageShare / shared : null

/** What the games of each player add up to, with the team each played for last; most games first. */
export type PlayerLine = { playerId: string; teamId: string | null; tally: EndTally }

/** The players of some games; `only` keeps the picks to count, such as those of one hero. */
export function playerLines(games: FeedGame[], only: (pick: FeedPick) => boolean = () => true): PlayerLine[] {
  const lines = new Map<string, PlayerLine>()
  // The games come newest first, so the team a player is listed with is the one they played for last.
  for (const game of games) {
    for (const side of game.sides) {
      for (const pick of side.picks) {
        if (!pick.playerId || !only(pick)) continue
        let line = lines.get(pick.playerId)
        if (!line)
          lines.set(pick.playerId, (line = { playerId: pick.playerId, teamId: side.teamId, tally: emptyTally() }))
        addGame(line.tally, game, side, pick)
      }
    }
  }
  return [...lines.values()].sort((x, y) => y.tally.games - x.tally.games || x.playerId.localeCompare(y.playerId))
}

/** What the games a hero was picked in add up to. */
export function heroTally(games: FeedGame[], heroKey: string): EndTally {
  const tally = emptyTally()
  for (const game of games) {
    for (const side of game.sides) {
      for (const pick of side.picks) if (pick.hero.key === heroKey) addGame(tally, game, side, pick)
    }
  }
  return tally
}

/** What a list of players is ordered by. */
export type PlayerOrder = "kda" | "kills" | "deaths" | "assists" | "dealt" | "taken" | "share" | "games"
export const PLAYER_ORDERS: PlayerOrder[] = ["kda", "kills", "deaths", "assists", "dealt", "taken", "share", "games"]

/** Games a player needs before an average of theirs is set against the others'. */
export const enoughGames = (games: number) => (games >= 40 ? 5 : games >= 10 ? 3 : 1)

/**
 * Whether a figure read in some games may stand beside a count of all of them: one end screen out of a long career says
 * nothing of the career.
 */
export const speaksFor = (read: number, games: number) => read > 0 && read >= enoughGames(games)

/** The figure a line is ordered by, or null where its games do not tell it. */
export function orderValue({ tally }: PlayerLine, by: PlayerOrder): number | null {
  switch (by) {
    case "kda":
      return kdaRatio(tally)
    case "kills":
      return perGame(tally.kills, tally.scored)
    case "deaths":
      return perGame(tally.deaths, tally.scored)
    case "assists":
      return perGame(tally.assists, tally.scored)
    case "dealt":
      return perMinute(tally.dealtTimed, tally.dealtSeconds)
    case "taken":
      return perMinute(tally.takenTimed, tally.takenSeconds)
    case "share":
      return damageShareOf(tally)
    case "games":
      return tally.games
  }
}

/**
 * The lines in the order asked for, highest first except deaths, which put the fewest first. A line that does not tell
 * the figure, or whose games are too few for the figure to mean much, goes after the rest.
 */
export function sortPlayers(lines: PlayerLine[], by: PlayerOrder, least: number): PlayerLine[] {
  const counted = (line: PlayerLine) => {
    const value = orderValue(line, by)
    const games =
      by === "dealt" || by === "share"
        ? line.tally.dealtGames
        : by === "taken"
          ? line.tally.takenGames
          : line.tally.scored
    return value != null && (by === "games" || games >= least) ? value : null
  }
  const sign = by === "deaths" ? 1 : -1
  return lines
    .map((line) => ({ line, value: counted(line) }))
    .sort((x, y) => {
      if (x.value == null || y.value == null) return x.value == null ? (y.value == null ? 0 : 1) : -1
      return sign * (x.value - y.value) || y.line.tally.games - x.line.tally.games
    })
    .map(({ line }) => line)
}

/** The numbers of a side read when its game ended, that a team can be set against the other with. */
export const SIDE_FIGURES = ["kills", "gold", "towers", "dragons", "slayers", "bosses"] as const
export type SideFigure = (typeof SIDE_FIGURES)[number]

/** The figures both sides of a game know, in the order they are shown. */
export const sideFigures = (a: SideStats | null | undefined, b: SideStats | null | undefined): SideFigure[] =>
  SIDE_FIGURES.filter((figure) => known(a?.[figure]) || known(b?.[figure]))
