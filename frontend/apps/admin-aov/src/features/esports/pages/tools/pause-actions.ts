import { formatClock } from "@/lib/clock"
import { pauseChange, pauseRefusal, pauseStartRefusal } from "../../model/pauses"
import type { GameDesk } from "../game-desk"
import { videoSecond } from "./moment-actions"

/** The key that marks where the game stops and where it runs again. */
export const PAUSE_KEY = "P"

/** Why the game on the desk can take no pause by its key; null when it can. */
export function pauseKeyRefusal(desk: GameDesk): string | null {
  if (!desk.videoId) return `Ván ${desk.view.number} không có video: tạm dừng được ghi theo video.`
  if (desk.pauseStart !== null) return null
  return pauseStartRefusal(desk.chapter, Math.floor(videoSecond(desk)))
}

/**
 * The key of a pause: the first press takes the second the game stops on screen, the next one the second it runs
 * again, and writes the pause between them, called by the team named in between. The clock of the game holds there,
 * and the moments after it keep theirs.
 */
export function pressPause(desk: GameDesk): void {
  const refusal = pauseKeyRefusal(desk)
  if (refusal) return desk.say(refusal)
  const now = Math.floor(videoSecond(desk))
  const start = desk.pauseStart
  if (start === null) return desk.onPauseStart(now)
  if (now <= start)
    return desk.say(`Game dừng từ ▸${formatClock(start)}: cho video chạy tới lúc game chạy lại rồi bấm ${PAUSE_KEY}.`)
  const refused = pauseRefusal(desk.chapter, start, now)
  if (refused) return desk.say(refused)
  const side = desk.pauseSide
  desk.onPauseStart(null)
  void desk.record(pauseChange(desk.chapter, null, start, now, side))
}
