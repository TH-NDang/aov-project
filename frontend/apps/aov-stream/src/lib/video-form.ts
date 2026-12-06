import type { WatchPlayerState } from "./watch-store.ts"
import type { RoomShape } from "./watch-types.ts"

/** How the one frame is laid out: parked, in its room, stuck to the window's top, or small in a corner. */
export type VideoForm = "none" | "room" | "pinned" | "mini"

/** The share of the video's place that has to be seen for the video to stay in it. */
export const SEEN_ENOUGH = 0.35

/** The most of the window's height that a video which sticks to its top may take. */
const MOST = 0.75

/**
 * The form the frame takes. Wide, the video goes on small once its place is scrolled away; paused, it scrolls away with
 * the page, though one that is small already stays, and one that was parked comes out only to play. Compact, it sticks
 * to the top of the page of its match, unless that leaves too little of the page to read. A video that was made small,
 * or was opened small over the page that is read, is small at once, also in a narrow window.
 */
export function videoForm({
  open,
  wide,
  here,
  shrunk,
  shape,
  seen,
  takes,
  playing,
  before,
}: {
  open: boolean
  wide: boolean
  /** Whether the page holds the place of the match that is open. */
  here: boolean
  /** Whether the reader asked for it small rather than in its room. */
  shrunk: boolean
  shape: RoomShape["shape"] | null
  /** The share of that place that is seen, 0 to 1. */
  seen: number
  /** The share of the window's height that the place takes. */
  takes: number
  playing: boolean
  before: VideoForm
}): VideoForm {
  if (!open) return "none"
  if (!wide) {
    if (!here) return shrunk ? "mini" : "none"
    return (shape === "stack" || shape === "bare") && takes <= MOST ? "pinned" : "room"
  }
  if (here && (seen >= SEEN_ENOUGH || (!playing && before !== "mini"))) return "room"
  return playing || shrunk || before !== "none" ? "mini" : "none"
}

/** How much of the window's top the video covers, under which what is scrolled to has to stand. */
export function coverOf(form: VideoForm, away: boolean, height: number): number {
  return form === "pinned" && !away ? height : 0
}

/** The states in which a video is heard, or is about to be. */
const HEARD: readonly WatchPlayerState[] = ["OPENING", "WAITING", "PLAYING"]

/**
 * Whether a video would be heard that nobody sees: a narrow window without its place shows it only where the reader
 * asked for it small.
 */
export function playsUnseen({
  wide,
  here,
  shrunk,
  player,
}: {
  wide: boolean
  here: boolean
  shrunk: boolean
  player: WatchPlayerState
}) {
  return !wide && !here && !shrunk && HEARD.includes(player)
}
