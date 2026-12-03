import type { GameContent, VodPause } from "@aov/community-contracts"
import { formatClock } from "@/lib/clock"
import type { RecordedChange } from "./desk"
import { atVideo } from "./game-times"
import type { GameChapter } from "./series-vod"
import { withPlayback } from "./timeline-io"
import { gameToVideo, videoToGame } from "./vod"

/**
 * A pause of the broadcast as the video shows it: the game clock stood at `pause.atSeconds` from the video second
 * `from` to `to`. Pauses are stored on the game clock, so the moments after one keep their clock and move with it.
 */
export type PauseSpan = { pause: VodPause; from: number; to: number }

const same = (a: VodPause, b: VodPause) => a.atSeconds === b.atSeconds && a.durationSeconds === b.durationSeconds

/** The pauses without one of them; another pause with the same values stays. */
function without(pauses: readonly VodPause[], pause: VodPause | null): VodPause[] {
  const at = pause ? pauses.findIndex((other) => same(other, pause)) : -1
  return at < 0 ? [...pauses] : pauses.filter((_, index) => index !== at)
}

/** The pauses of a game in its video, in order; none until its 0:00 has a place there. */
export function pauseSpans(chapter: GameChapter): PauseSpan[] {
  if (!chapter.live) return []
  return chapter.sync.pauses
    .filter((pause) => pause.durationSeconds > 0 && pause.atSeconds >= 0)
    .sort((a, b) => a.atSeconds - b.atSeconds)
    .map((pause) => {
      const from = gameToVideo(chapter.sync, pause.atSeconds) ?? chapter.start
      return { pause, from, to: from + pause.durationSeconds }
    })
}

/** The span of the pause that stands at a second of the game clock, as a retimed edge names it. */
export const pauseSpanAt = (chapter: GameChapter, atSeconds: number) =>
  pauseSpans(chapter).find((span) => span.pause.atSeconds === atSeconds) ?? null

/** Where one stretch of video puts a pause: the clock it holds at, with `except` taken out of the pauses before it. */
export function placePause(chapter: GameChapter, from: number, to: number, except: VodPause | null = null): VodPause {
  const sync = { ...chapter.sync, pauses: without(chapter.sync.pauses, except) }
  return { atSeconds: Math.round(videoToGame(sync, from) ?? 0), durationSeconds: Math.round(to - from) }
}

/** Why the game may not stop at a video second: outside its play, or inside a pause it has already. */
export function pauseStartRefusal(chapter: GameChapter, second: number): string | null {
  if (!chapter.live) return "Đặt lúc vào trận trước khi ghi tạm dừng."
  if (second < chapter.start) return `Tạm dừng phải sau lúc vào trận (${atVideo(chapter.start)}).`
  if (chapter.ended && second >= chapter.end) return `Ván đã kết thúc ở ${atVideo(chapter.end)}.`
  const inside = pauseSpans(chapter).find((span) => second >= span.from && second < span.to)
  return inside ? `Chỗ này đã nằm trong đoạn tạm dừng lúc ${formatClock(inside.pause.atSeconds)}.` : null
}

/**
 * Why a stretch of video may not be a pause of the game; null when it may. `except` is the pause it replaces. The
 * game ends that much later in the video, so it may not reach the next game, whose start is `nextFrom`.
 */
export function pauseRefusal(
  chapter: GameChapter,
  from: number,
  to: number,
  { except = null, nextFrom = null }: { except?: VodPause | null; nextFrom?: number | null } = {},
): string | null {
  if (!chapter.live) return "Đặt lúc vào trận trước khi ghi tạm dừng."
  if (from < chapter.start) return `Tạm dừng phải sau lúc vào trận (${atVideo(chapter.start)}).`
  if (chapter.ended && from >= chapter.end) return `Ván đã kết thúc ở ${atVideo(chapter.end)}.`
  if (Math.round(to) - Math.round(from) < 1) return "Lúc chạy lại phải sau lúc dừng."
  const clash = pauseSpans(chapter).find(
    (span) => !(except && same(span.pause, except)) && from < span.to && to > span.from,
  )
  if (clash)
    return `Trùng đoạn tạm dừng lúc ${formatClock(clash.pause.atSeconds)} (${atVideo(clash.from)}–${atVideo(clash.to)}).`
  const longer = Math.round(to - from) - (except?.durationSeconds ?? 0)
  if (chapter.ended && nextFrom != null && longer > 0 && chapter.end + longer >= nextFrom)
    return `Ván sẽ lấn sang ván sau, bắt đầu ở ${atVideo(nextFrom)}.`
  return null
}

/** The game with the pauses `out` taken away and `into` put in, in clock order. */
function swapPauses(content: GameContent, out: VodPause[], into: VodPause[]): GameContent {
  const kept = out.reduce<VodPause[]>((pauses, pause) => without(pauses, pause), content.timeline?.pauses ?? [])
  return withPlayback(content, { pauses: [...kept, ...into.filter((pause) => pause.durationSeconds > 0)] })
}

const words = (pause: VodPause) => `${formatClock(pause.atSeconds)}, dừng ${formatClock(pause.durationSeconds)}`

/**
 * Writes the stretch of video from `from` to `to` as a pause, in place of `before` when it edits one. A pause that
 * begins where another ends holds the clock at the same second: that one grows instead. Each way is made to the game as
 * it is when it is written, so two changes within one save do not undo each other.
 */
export function pauseChange(chapter: GameChapter, before: VodPause | null, from: number, to: number): RecordedChange {
  const placed = placePause(chapter, from, to, before)
  const others = without(chapter.sync.pauses, before)
  const joined = others.find((pause) => pause.atSeconds === placed.atSeconds) ?? null
  const after = joined ? { ...placed, durationSeconds: joined.durationSeconds + placed.durationSeconds } : placed
  const out = [before, joined].filter((pause): pause is VodPause => pause !== null)
  return {
    text:
      before && !joined ? `Đã sửa tạm dừng: ${words(before)} → ${words(after)}` : `Đã ghi tạm dừng lúc ${words(after)}`,
    apply: (current) => swapPauses(current, out, [after]),
    revert: (current) => swapPauses(current, [after], out),
  }
}

export function removePauseChange(pause: VodPause): RecordedChange {
  return {
    text: `Đã xóa đoạn tạm dừng lúc ${formatClock(pause.atSeconds)}`,
    apply: (content) => swapPauses(content, [pause], []),
    revert: (content) => swapPauses(content, [], [pause]),
  }
}
