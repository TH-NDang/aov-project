import type { GameContent } from "@aov/community-contracts"
import { confirmAction } from "@/components/confirm-dialog"
import { LANE_LABELS } from "@/lib/lanes"
import type { GameSeat } from "../../model/game-view"
import { pictureSeats } from "../../model/picture-drops"
import type { PictureThing } from "../../model/picture-reading"
import { changeSeats } from "../../model/seat-changes"
import { seatSide, type SeatKey } from "../../model/timeline"
import type { GameDesk } from "../game-desk"

export const seatOf = (desk: GameDesk, key: SeatKey): GameSeat =>
  desk.view.sides[seatSide(key)].seats.find((value) => value.key === key)!
export const placeOf = (desk: GameDesk, seat: GameSeat) =>
  `${LANE_LABELS[seat.lane].name} của ${desk.view.sides[seat.side].team.shortName}`

/** The name of a player of the team of a seat, as the roster or the line-up gives it. */
const nameIn = (desk: GameDesk, key: SeatKey) => (id: string | null) => {
  const { seats, team } = desk.view.sides[seatSide(key)]
  return (
    desk.roster(team.id).find((member) => member.id === id)?.name ??
    seats.find((value) => value.playerId === id)?.playerName ??
    "chưa rõ tuyển thủ"
  )
}

/**
 * Names who played a seat. Somebody seated in another lane of the team changes places with the one who leaves this one.
 * Answers whether it was recorded.
 */
export async function setPlayer(desk: GameDesk, key: SeatKey, playerId: string | null): Promise<boolean> {
  const { seats } = desk.view.sides[seatSide(key)]
  const old = seatOf(desk, key)
  const before = old.playerId ?? null
  const name = nameIn(desk, key)
  if (before === playerId) {
    desk.say(`${name(playerId)} đã ở ${placeOf(desk, old)}.`)
    return false
  }
  const other = playerId ? seats.find((value) => value.key !== key && value.playerId === playerId) : undefined
  if (before) {
    const accepted = await confirmAction({
      title: other ? `Đổi chỗ ${name(before)} và ${name(playerId)}?` : `Đổi tuyển thủ ${placeOf(desk, old)}?`,
      description: other
        ? `${name(playerId)} sang ${LANE_LABELS[old.lane].name}, ${name(before)} sang ${LANE_LABELS[other.lane].name}.`
        : `${name(before)} → ${name(playerId)}.`,
      confirmLabel: other ? "Đổi chỗ" : "Đổi tuyển thủ",
    })
    if (!accepted) return false
  }
  const write = (seated: string | null, beside: string | null) => (current: GameContent) => {
    const next = changeSeats([key], (value) => ({ ...value, playerId: seated }))(current)
    return other ? changeSeats([other.key], (value) => ({ ...value, playerId: beside }))(next) : next
  }
  return desk.record({
    text: other
      ? `Đã đổi chỗ ${name(playerId)} và ${before ? name(before) : "ghế trống"}`
      : `Đã ghi ${name(playerId)} ở ${placeOf(desk, old)}`,
    apply: write(playerId, before),
    revert: write(before, playerId),
  })
}

/**
 * Seats the players read from a picture, each in the lane the picture shows beside the name, as one change with one
 * undo. A player the picture moves to another lane leaves the seat they had, which stays empty unless the picture fills
 * it. Replacing players already recorded is asked first.
 */
export async function seatPlayers(desk: GameDesk, players: readonly PictureThing[]): Promise<boolean> {
  const { content } = desk.entry
  const wanted = pictureSeats(content, players)
  const next = new Map<SeatKey, string | null>()
  const before = new Map<SeatKey, string | null>()
  for (const side of Object.values(desk.view.sides))
    for (const seat of side.seats) {
      const was = seat.playerId ?? null
      const now = wanted.get(seat.key) ?? (was && [...wanted.values()].includes(was) ? null : was)
      if (now === was) continue
      next.set(seat.key, now)
      before.set(seat.key, was)
    }
  if (!next.size) {
    desk.say(wanted.size ? "Đội hình đã đúng như ảnh." : "Ảnh không cho biết đường của tuyển thủ nào trong ván này.")
    return false
  }
  const replaced = [...before].filter(([key, was]) => was && next.get(key) !== was)
  if (replaced.length) {
    const accepted = await confirmAction({
      title: `Đổi ${replaced.length} tuyển thủ đã ghi?`,
      description: replaced
        .map(
          ([key, was]) =>
            `${placeOf(desk, seatOf(desk, key))}: ${nameIn(desk, key)(was)} → ${next.get(key) ? nameIn(desk, key)(next.get(key)!) : "trống"}`,
        )
        .join(". "),
      confirmLabel: "Xếp theo ảnh",
    })
    if (!accepted) return false
  }
  const write = (seats: Map<SeatKey, string | null>) =>
    changeSeats([...seats.keys()], (value, key) => ({ ...value, playerId: seats.get(key) ?? null }))
  return desk.record({
    text: `Đã xếp ${wanted.size} tuyển thủ theo ảnh`,
    apply: write(next),
    revert: write(before),
  })
}
