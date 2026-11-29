import type { Fight } from "@aov/community-contracts"
import { formatClock } from "@/lib/clock"
import { replaceFight } from "../../model/fights"
import { pressedSecond } from "../../model/quick-moment"
import type { GameDesk } from "../game-desk"
import { momentRefusal, videoSecond } from "./moment-actions"

const fightName = (fight: Fight) => `giao tranh lúc ${formatClock(fight.fromSeconds)}`

/**
 * The key of a teamfight: the first press starts one at the second on screen, the next ends it there and opens its form
 * with both times. A game without a video takes its fights in the form alone, at typed times.
 */
export function pressFight(desk: GameDesk): void {
  if (!desk.videoId) return desk.onForm({ fight: {} })
  const refusal = momentRefusal(desk)
  if (refusal) return desk.say(refusal)
  const now = Math.floor(videoSecond(desk))
  const start = desk.fightStart
  if (start === null) return desk.onFightStart(now)
  if (pressedSecond(desk.chapter, now) <= pressedSecond(desk.chapter, start))
    return desk.say(`Giao tranh bắt đầu lúc ▸${formatClock(start)}: cho video chạy qua mốc đó rồi bấm kết thúc.`)
  desk.onFightStart(null)
  desk.onForm({ fight: { from: start, to: now } })
}

/** Saves what the form holds and closes it; a refused save brings the form back with what was typed. */
export function saveFight(desk: GameDesk, fight: Fight, editing: Fight | null): void {
  const stored = editing
    ? (desk.entry.content.timeline?.fights?.find((entry) => entry.id === editing.id) ?? null)
    : null
  desk.onForm(null)
  desk.onActive(fight.id)
  void desk
    .record({
      text: `${stored ? "Đã sửa" : "Đã ghi"} ${fightName(fight)}`,
      apply: (content) => replaceFight(content, stored, fight),
      revert: (content) => replaceFight(content, fight, stored),
    })
    .then((saved) => {
      if (!saved) desk.onForm({ fight: stored ? { editing: stored, refused: fight } : { refused: fight } })
    })
}

export function deleteFight(desk: GameDesk, fight: Fight): void {
  if (desk.activeId === fight.id) desk.onActive(null)
  void desk.record({
    text: `Đã xóa ${fightName(fight)}`,
    apply: (content) => replaceFight(content, fight, null),
    revert: (content) => replaceFight(content, null, fight),
  })
}
