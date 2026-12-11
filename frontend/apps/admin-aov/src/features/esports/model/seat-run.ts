import type { GameContent, Participant } from "@aov/community-contracts"
import type { ItemIndex } from "./build"
import type { LoadoutPart } from "./loadout"
import { SEAT_PARTS, partState } from "./seat-progress"
import { seatKey, type SeatKey } from "./timeline"

/** Whether a part of a player asks for nothing more: it is recorded whole, or the source never showed it. */
export function partSettled(
  participant: Participant,
  part: LoadoutPart,
  duration: number | null | undefined,
  index?: ItemIndex,
): boolean {
  const state = partState(participant, part, duration, index)
  return state === "done" || state === "hidden"
}

/** One part recorded down both teams: how far it is, and who comes next. */
export type SeatRun = {
  settled: number
  total: number
  /** The next player after the one on screen who still lacks the part, from the top again after the last. */
  next: SeatKey | null
  /** With nobody left: the next part somebody still lacks. */
  nextPart: LoadoutPart | null
}

export function seatRun(content: GameContent, part: LoadoutPart, here: SeatKey, index?: ItemIndex): SeatRun {
  const seats = content.sides.flatMap(({ side, participants }) =>
    participants.map((participant) => ({ key: seatKey(side, participant.lane), participant })),
  )
  const lacks = (wanted: LoadoutPart) => (seat: (typeof seats)[number]) =>
    !partSettled(seat.participant, wanted, content.durationSeconds, index)
  const at = seats.findIndex((seat) => seat.key === here)
  const order = [...seats.slice(at + 1), ...seats.slice(0, Math.max(0, at))]
  const start = SEAT_PARTS.indexOf(part)
  const others = [...SEAT_PARTS.slice(start + 1), ...SEAT_PARTS.slice(0, start)]
  return {
    settled: seats.filter((seat) => !lacks(part)(seat)).length,
    total: seats.length,
    next: order.find(lacks(part))?.key ?? null,
    nextPart: seats.some(lacks(part)) ? null : (others.find((other) => seats.some(lacks(other))) ?? null),
  }
}
