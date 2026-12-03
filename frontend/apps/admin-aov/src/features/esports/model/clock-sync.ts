import type { VodPause } from "@aov/community-contracts"
import type { RecordedChange } from "./desk"
import { pauseChange, pauseSpanAt } from "./pauses"
import { chapterClock, type GameChapter } from "./series-vod"
import { gameToVideo } from "./vod"

/**
 * What the clock the game shows on screen says at a video second, against what is recorded. The broadcast may come
 * into a game after its 0:00, so a game is placed by the clock on screen rather than by its first frame; and a clock
 * that is behind once the game runs means it stood still for a while that no pause holds yet.
 */
export type ClockReading = {
  /** The clock typed from the screen. */
  shown: number
  /** The clock the recorded 0:00 and pauses give at that second; null where the game is not played yet. */
  recorded: number | null
  /** Where 0:00 goes for the screen to be right, with the pauses that came before that clock. */
  start: number
  /** Seconds the game stood still that no pause holds, when the screen is behind the recorded clock. */
  stillFor: number | null
}

/** Seconds of the video the recorded pauses take before a second of the game clock. */
const pausedBefore = (pauses: VodPause[], gameSecond: number) =>
  pauses
    .filter((pause) => pause.durationSeconds > 0 && pause.atSeconds < gameSecond)
    .reduce((total, pause) => total + pause.durationSeconds, 0)

export function readClock(chapter: GameChapter, videoSecond: number, shown: number): ClockReading {
  const start = Math.max(0, Math.round(videoSecond - shown - pausedBefore(chapter.sync.pauses, shown)))
  const playing = chapter.live && videoSecond >= chapter.start
  const recorded = playing ? Math.floor(chapterClock(chapter, videoSecond)) : null
  const stillFor = recorded !== null && recorded > shown ? recorded - shown : null
  return { shown, recorded, start, stillFor }
}

/**
 * The game stood still at a second of its clock for so long: a pause there grows, otherwise one is added, right where
 * the video shows that clock. A pause read while the game still stands is made longer by the next reading once it
 * runs again. Everything after it keeps its place in the video.
 */
export function stillChange(chapter: GameChapter, atSeconds: number, durationSeconds: number): RecordedChange {
  const held = pauseSpanAt(chapter, atSeconds)
  const from = held ? held.to : (gameToVideo(chapter.sync, atSeconds) ?? chapter.start)
  return pauseChange(chapter, null, from, from + durationSeconds)
}
