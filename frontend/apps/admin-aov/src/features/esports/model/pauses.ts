import type { GameContent, VodPause } from "@aov/community-contracts"
import { formatClock } from "@/lib/clock"
import type { RecordedChange } from "./desk"
import { atVideo } from "./game-times"
import type { GameChapter } from "./series-vod"
import { withPlayback } from "./timeline-io"
import { gameToVideo, videoToGame } from "./vod"

/**
 * A pause of the broadcast as the video shows it: the game clock stood at `pause.atSeconds` from the video second
 * `from` to `to`. A pause belongs to the video: adding, moving or removing one keeps everything else where the video
 * shows it, and reads its game clock again.
 */
export type PauseSpan = { pause: VodPause; from: number; to: number }

/** A stretch of video the game stood still in. */
type Stretch = { from: number; to: number }

const same = (a: VodPause, b: VodPause) => a.atSeconds === b.atSeconds && a.durationSeconds === b.durationSeconds

const validPauses = (pauses: readonly VodPause[]) =>
  pauses.filter((pause) => pause.durationSeconds > 0 && pause.atSeconds >= 0).sort((a, b) => a.atSeconds - b.atSeconds)

/** Where pauses lie in a video whose 0:00 is at `start`, in order. */
function stretchesOf(start: number, pauses: readonly VodPause[]): Stretch[] {
  let paused = 0
  return validPauses(pauses).map((pause) => {
    const from = start + pause.atSeconds + paused
    paused += pause.durationSeconds
    return { from, to: from + pause.durationSeconds }
  })
}

/** The pauses that stretches of video make, for a game whose 0:00 is at `start`; stretches that touch are one pause. */
function pausesOn(start: number, stretches: readonly Stretch[]): VodPause[] {
  const pauses: VodPause[] = []
  let paused = 0
  for (const { from, to } of [...stretches].sort((a, b) => a.from - b.from)) {
    const length = Math.round(to - from)
    if (length < 1) continue
    const atSeconds = Math.max(0, Math.round(from - start - paused))
    const last = pauses.at(-1)
    if (last && last.atSeconds === atSeconds) last.durationSeconds += length
    else pauses.push({ atSeconds, durationSeconds: length })
    paused += length
  }
  return pauses
}

/** Stretches of video with one more, joined to those it touches or overlaps. */
function joined(stretches: readonly Stretch[], added: Stretch): Stretch[] {
  return [...stretches, added]
    .sort((a, b) => a.from - b.from)
    .reduce<Stretch[]>((all, stretch) => {
      const last = all.at(-1)
      if (last && stretch.from <= last.to) last.to = Math.max(last.to, stretch.to)
      else all.push({ ...stretch })
      return all
    }, [])
}

/** Stretches of video with one cut out of them. */
function cut(stretches: readonly Stretch[], removed: Stretch): Stretch[] {
  return stretches.flatMap(({ from, to }) =>
    [
      { from, to: Math.min(to, removed.from) },
      { from: Math.max(from, removed.to), to },
    ].filter((part) => part.to > part.from),
  )
}

/**
 * The game with other pauses, every second of its clock read again so that it keeps its place in the video: moments,
 * fights, items, what the broadcast showed and the end. What lay inside a new pause stands at its start.
 */
function withPauses(content: GameContent, pauses: VodPause[]): GameContent {
  const start = content.sourceTimestampSeconds
  const before = content.timeline?.pauses ?? []
  if (start == null) return withPlayback(content, { pauses })
  const old = { url: "", startSecond: start, pauses: before }
  const next = { url: "", startSecond: start, pauses }
  const move = (second: number) => Math.round(videoToGame(next, gameToVideo(old, second)!)!)
  const maybe = (second: number | null | undefined) => (second == null ? second : move(second))
  const loadout = <T extends { observedAtSeconds?: number | null }>(shown: T): T =>
    shown.observedAtSeconds == null ? shown : { ...shown, observedAtSeconds: move(shown.observedAtSeconds) }
  const moved: GameContent = {
    ...content,
    durationSeconds: maybe(content.durationSeconds),
    sides: content.sides.map((side) => ({
      ...side,
      participants: side.participants.map((player) => ({
        ...player,
        arcana: loadout(player.arcana),
        enchantments: loadout(player.enchantments),
        spellObservedAtSeconds: maybe(player.spellObservedAtSeconds),
        equipmentSnapshots: player.equipmentSnapshots.map((shot) => ({ ...shot, atSeconds: move(shot.atSeconds) })),
        equipmentEvents: player.equipmentEvents.map((event) => ({ ...event, atSeconds: move(event.atSeconds) })),
        ...(player.build && { build: player.build.map((step) => ({ ...step, atSeconds: maybe(step.atSeconds) })) }),
      })),
    })),
    timeline: content.timeline && {
      ...content.timeline,
      events: content.timeline.events.map((event) => ({ ...event, atSeconds: move(event.atSeconds) })),
      ...(content.timeline.fights && {
        fights: content.timeline.fights.map((fight) => ({
          ...fight,
          fromSeconds: move(fight.fromSeconds),
          toSeconds: move(fight.toSeconds),
        })),
      }),
    },
  }
  return withPlayback(moved, { pauses })
}

/** The game with its pause stretches changed by `change`, read on the game as it is now. */
function reshaped(content: GameContent, change: (stretches: Stretch[]) => Stretch[]): GameContent {
  const start = content.sourceTimestampSeconds
  const pauses = content.timeline?.pauses ?? []
  if (start == null) return content
  return withPauses(content, pausesOn(start, change(stretchesOf(start, pauses))))
}

/** The pauses of a game in its video, in order; none until its 0:00 has a place there. */
export function pauseSpans(chapter: GameChapter): PauseSpan[] {
  if (!chapter.live) return []
  const stretches = stretchesOf(chapter.start, chapter.sync.pauses)
  return validPauses(chapter.sync.pauses).map((pause, index) => ({ pause, ...stretches[index]! }))
}

/** The span of the pause that stands at a second of the game clock, as a retimed edge names it. */
export const pauseSpanAt = (chapter: GameChapter, atSeconds: number) =>
  pauseSpans(chapter).find((span) => span.pause.atSeconds === atSeconds) ?? null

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
 * game ends where the video shows it, so a pause runs again before that.
 */
export function pauseRefusal(
  chapter: GameChapter,
  from: number,
  to: number,
  { except = null }: { except?: VodPause | null } = {},
): string | null {
  if (!chapter.live) return "Đặt lúc vào trận trước khi ghi tạm dừng."
  if (from < chapter.start) return `Tạm dừng phải sau lúc vào trận (${atVideo(chapter.start)}).`
  if (chapter.ended && from >= chapter.end) return `Ván đã kết thúc ở ${atVideo(chapter.end)}.`
  if (Math.round(to) - Math.round(from) < 1) return "Lúc chạy lại phải sau lúc dừng."
  if (chapter.ended && to >= chapter.end) return `Game phải chạy lại trước lúc kết thúc (${atVideo(chapter.end)}).`
  const clash = pauseSpans(chapter).find(
    (span) => !(except && same(span.pause, except)) && from < span.to && to > span.from,
  )
  if (clash)
    return `Trùng đoạn tạm dừng lúc ${formatClock(clash.pause.atSeconds)} (${atVideo(clash.from)}–${atVideo(clash.to)}).`
  return null
}

const words = (pause: VodPause) => `${formatClock(pause.atSeconds)}, dừng ${formatClock(pause.durationSeconds)}`

/**
 * Writes the stretch of video from `from` to `to` as a pause, in place of `before` when it edits one. A pause that
 * touches another joins it. Everything else keeps its place in the video. Each way is made to the game as it is when
 * it is written, so two changes within one save do not undo each other.
 */
export function pauseChange(chapter: GameChapter, before: VodPause | null, from: number, to: number): RecordedChange {
  const added = { from: Math.round(from), to: Math.round(to) }
  const old = before && pauseSpans(chapter).find((span) => same(span.pause, before))
  const removed = old ? { from: old.from, to: old.to } : null
  const stretches = stretchesOf(chapter.start, chapter.sync.pauses)
  const result = joined(removed ? cut(stretches, removed) : stretches, added)
  // Joined stretches touch nothing, so each is one pause of the result.
  const index = result.findIndex((stretch) => stretch.from <= added.from && stretch.to >= added.to)
  const written = pausesOn(chapter.start, result)[index]!
  const grew = result[index]!.to - result[index]!.from > added.to - added.from
  return {
    text:
      before && !grew
        ? `Đã sửa tạm dừng: ${words(before)} → ${words(written)}`
        : `Đã ghi tạm dừng lúc ${words(written)}`,
    apply: (current) => reshaped(current, (all) => joined(removed ? cut(all, removed) : all, added)),
    revert: (current) => reshaped(current, (all) => (removed ? joined(cut(all, added), removed) : cut(all, added))),
  }
}

/** Takes a pause away; everything after it keeps its place in the video, so its clock runs on through it. */
export function removePauseChange(chapter: GameChapter, pause: VodPause): RecordedChange {
  const span = pauseSpans(chapter).find((candidate) => same(candidate.pause, pause))
  const text = `Đã xóa đoạn tạm dừng lúc ${formatClock(pause.atSeconds)}`
  if (!span) {
    // Without its 0:00 in the video a game holds its pauses by the clock alone.
    const others = (content: GameContent) => content.timeline?.pauses ?? []
    return {
      text,
      apply: (content) => {
        const pauses = others(content)
        const at = pauses.findIndex((other) => same(other, pause))
        return withPlayback(content, { pauses: pauses.filter((_, index) => index !== at) })
      },
      revert: (content) => withPlayback(content, { pauses: [...others(content), pause] }),
    }
  }
  const removed = { from: span.from, to: span.to }
  return {
    text,
    apply: (current) => reshaped(current, (all) => cut(all, removed)),
    revert: (current) => reshaped(current, (all) => joined(all, removed)),
  }
}
