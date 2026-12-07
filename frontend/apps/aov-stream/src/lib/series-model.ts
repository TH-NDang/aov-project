import type { GameSide, Lane, PublishedGame, Selection, Side, TimelineEvent } from "@aov/community-contracts"
import { settlesBestOf } from "@aov/ui/lib/match-in-play"
import { LANES, present } from "./tournament-model.ts"

/** The team that won a game, or null while its winner is not recorded. */
export function gameWinner(game: Pick<PublishedGame, "content">): string | null {
  const { winner, sides } = game.content
  return sides.find((side) => side.side === winner)?.teamId ?? null
}

/**
 * When the games of a match were last published, once their winners settle it; null while the match may still take
 * another game. A page reading a match being played stops some minutes after this, when nothing else came.
 */
export function settledGamesAt(games: readonly Pick<PublishedGame, "content" | "publishedAt">[], bestOf: number) {
  const wins = new Map<string, number>()
  for (const game of games) {
    const team = gameWinner(game)
    if (team) wins.set(team, (wins.get(team) ?? 0) + 1)
  }
  const [a = 0, b = 0] = wins.values()
  return settlesBestOf(bestOf, a, b) ? Math.max(...games.map((game) => Date.parse(game.publishedAt))) : null
}

export type DraftCell = { game: PublishedGame; hero: Selection; won: boolean | null; mvp: boolean } | null
export type DraftRow = {
  /** The player, or the lane while a game does not name who played it. */
  key: string
  playerId: string | null
  lane: Lane
  /** One cell per game, in the order of the games. */
  cells: DraftCell[]
}

/**
 * The heroes a team picked over the games of a match: one row per player and lane, in lane order, and one cell per
 * game. A player who was substituted or changed lanes gets a row of their own, so every cell says who played it. A
 * hero not picked yet while its game is being drafted leaves its cell empty.
 */
export function draftRows(games: PublishedGame[], teamId: string): DraftRow[] {
  const rows = new Map<string, DraftRow>()
  games.forEach((game, at) => {
    const side = game.content.sides.find((item) => item.teamId === teamId)
    const winner = gameWinner(game)
    for (const seat of side?.participants ?? []) {
      if (game.drafting && !present(seat.hero)) continue
      const key = `${seat.lane}:${seat.playerId ?? ""}`
      const row = rows.get(key) ?? {
        key,
        playerId: seat.playerId ?? null,
        lane: seat.lane,
        cells: games.map((): DraftCell => null),
      }
      row.cells[at] = {
        game,
        hero: seat.hero,
        won: winner == null ? null : winner === teamId,
        mvp: !!seat.playerId && seat.playerId === game.content.mvpPlayerId,
      }
      rows.set(key, row)
    }
  })
  return [...rows.values()].sort((x, y) => LANES.indexOf(x.lane) - LANES.indexOf(y.lane))
}

/** Both players of each lane of a game, in lane order; a lane nobody is recorded in is left out. */
export function laneDuels([a, b]: [GameSide, GameSide]) {
  return LANES.flatMap((lane) => {
    const duel = {
      lane,
      a: a.participants.find((seat) => seat.lane === lane),
      b: b.participants.find((seat) => seat.lane === lane),
    }
    return duel.a || duel.b ? [duel] : []
  })
}

type Turn = NonNullable<PublishedGame["content"]["draft"]>["turns"][number]

const sameHero = (turn: Turn, hero: Selection) =>
  !!turn.hero && (turn.hero.id && hero.id ? turn.hero.id === hero.id : !!hero.name && turn.hero.name === hero.name)

/**
 * The turn of the draft each hero of a game was banned or picked at, counted over the whole draft as the record keeps
 * it. A hero is found among the turns of its side; a ban nobody made or saw takes the place of its side's turns it has
 * among the side's bans. Null where the order is not recorded.
 */
export function draftTurns(game: Pick<PublishedGame, "content">) {
  const turns = game.content.draft?.turns ?? []
  const of = (side: Side, kind: Turn["kind"]) =>
    turns.filter((turn) => turn.side === side && turn.kind === kind).sort((x, y) => x.order - y.order)
  return {
    known: turns.length > 0,
    pick: (side: Side, hero: Selection | null | undefined): number | null =>
      (present(hero) && of(side, "PICK").find((turn) => sameHero(turn, hero))?.order) || null,
    ban: (side: Side, index: number, hero: Selection | null | undefined): number | null => {
      const bans = of(side, "BAN")
      if (present(hero)) return bans.find((turn) => sameHero(turn, hero))?.order ?? null
      const turn = bans[index]
      return turn && !present(turn.hero) ? turn.order : null
    },
  }
}

export type TimelineRow = { event: TimelineEvent; side: Side | null; kills: Record<Side, number> }

/** The moments of a game in order, each with the side it belongs to and the kills of both sides up to then. */
export function timelineRows(game: Pick<PublishedGame, "content">): TimelineRow[] {
  const kills: Record<Side, number> = { BLUE: 0, RED: 0 }
  return [...(game.content.timeline?.events ?? [])]
    .sort((x, y) => x.atSeconds - y.atSeconds)
    .map((event) => {
      const side = event.side ?? event.killer?.side ?? event.by?.side ?? null
      if (event.kind === "KILL" && event.killer) kills[event.killer.side] += 1
      return { event, side, kills: { ...kills } }
    })
}

/** The room a mark of the track takes, as a share of the game's length. */
const MARK = 0.046

export type TrackMark = { event: TimelineEvent; share: number; level: number }

/**
 * The moments of each side along the length of a game. A mark that would meet the one before it steps to the next
 * level, away from the line.
 */
export function trackLanes(rows: TimelineRow[], seconds: number) {
  const lane = (side: Side) => {
    const ends: number[] = []
    const marks = rows
      .filter((row) => row.side === side)
      .map(({ event }): TrackMark => {
        const share = Math.min(1, Math.max(0, event.atSeconds / seconds))
        const free = ends.findIndex((end) => end <= share)
        const level = free < 0 ? ends.length : free
        ends[level] = share + MARK
        return { event, share, level }
      })
    return { marks, levels: Math.max(1, ends.length) }
  }
  return { BLUE: lane("BLUE"), RED: lane("RED") }
}
