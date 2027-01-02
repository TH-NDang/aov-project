import type { GameSide, Participant, PublishedGame } from "@aov/community-contracts"
import type { WatchFight } from "./watch-types.ts"

/*
 * What a link can name inside a game: one player with their build, or one teamfight. The link keeps what a later
 * correction of the record leaves true: the player, or the second of the game a fight began at, never its number in a
 * list.
 */

/** A player's place in a game: the side and the one who sat there. */
export type GameSeat = { side: GameSide; seat: Participant }

/** What a link calls a player of a game: their id, or the side and lane of a seat nobody has named yet. */
export const seatKey = ({ side, seat }: GameSeat) => seat.playerId || `${side.side}-${seat.lane}`.toLowerCase()

/** The player of a game a link names; null where the game has no such player. */
export function findSeat({ content }: Pick<PublishedGame, "content">, key: string | null | undefined): GameSeat | null {
  if (!key) return null
  for (const side of content.sides)
    for (const seat of side.participants) if (seatKey({ side, seat }) === key) return { side, seat }
  // The seat was named after the link was made, so its side and lane still find it.
  for (const side of content.sides)
    for (const seat of side.participants)
      if (seatKey({ side, seat: { ...seat, playerId: null } }) === key) return { side, seat }
  return null
}

/** Seconds by which the start of a fight may have been corrected since a link to it was made. */
const MOVED = 45

/** The fight of a game that a second of it names: the one it is in, else the nearest; null where none is near. */
export function fightNear<Fight extends Pick<WatchFight, "from" | "to">>(
  fights: readonly Fight[],
  second: number | null | undefined,
): Fight | null {
  if (second == null) return null
  const away = ({ from, to }: Fight) => (second < from ? from - second : Math.max(0, second - to))
  const nearest = [...fights].sort(
    (a, b) => away(a) - away(b) || Math.abs(a.from - second) - Math.abs(b.from - second),
  )[0]
  return nearest && away(nearest) <= MOVED ? nearest : null
}
