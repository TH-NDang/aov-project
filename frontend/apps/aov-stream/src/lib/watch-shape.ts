import type { RoomBar, RoomShape } from "./watch-types.ts"

/** The least height of the video: what YouTube allows, and what it gets beside a companion. */
const LEAST_HEIGHT = 200
const LEAST_HEIGHT_BESIDE = 210
/**
 * The least width of a companion beside the video: in a turned phone, where its five faces stand side by side, in a
 * window under 1240 px, and over it, where it grows with the window from 1600 px on, a fifth of it up to `large`.
 */
const LEAST_COMPANION = { turned: 264, narrow: 296, wide: 320, large: 400 }
const WIDEST_COMPANION = 420

const heightOf = (width: number) => Math.round((width * 9) / 16)
const widthOf = (height: number) => (height * 16) / 9

/**
 * The height of what stands under the video. The story of a match is a strip of its games over the staff of the one
 * being watched, which on a phone has its games as tabs; a phone turned on its side keeps the strip alone. A video of
 * which no game is known, and a broadcast that is on, have nothing under them.
 */
function barHeight(kind: RoomBar, shape: RoomShape["shape"], phone: boolean) {
  if (kind === "NONE" || kind === "CHAT") return 0
  if (kind === "TABS") return phone || shape === "turned" ? 56 : 60
  if (shape === "turned") return 52
  return phone ? 146 : 136
}

/** The height of the line that says what match it is, over the video; in a turned phone it heads the companion. */
const topHeight = (shape: RoomShape["shape"], phone: boolean) => (shape === "turned" ? 44 : phone ? 48 : 52)

const densityOf = (height: number): RoomShape["density"] =>
  height >= 620 ? "roomy" : height >= 500 ? "short" : height >= 360 ? "mid" : "tight"

type Size = { width: number; height: number }
const isSideways = ({ width, height }: Size) => width > height

/** Whether a screen has been turned on its side; a keyboard that takes the half of it leaves its width. */
export const turnedOver = (before: Size, now: Size) =>
  isSideways(now) && !isSideways(before) && now.width > before.width

/**
 * Whether the room has the whole screen, so the bar at the bottom of a phone gives way to it: a narrow screen on its
 * side, where the video takes the height of the screen. Upright, the room is a page like another under its video.
 */
export const wholeScreen = (size: Size) => size.width < 900 && isSideways(size)

/** How the watch room stands in a window: where the companion goes, and how large the video can be. */
export function shapeOf(width: number, height: number, kind: RoomBar): RoomShape {
  const compact = width < 900
  const turned =
    compact && width / height >= 1.5 && height < 520 && heightOf(width - LEAST_COMPANION.turned) >= LEAST_HEIGHT
  const side = !compact && width / height >= 1.15
  const shape = kind === "NONE" ? "bare" : turned ? "turned" : side ? "side" : "stack"
  const phone = width < 600 && (shape === "bare" || shape === "stack")
  const bar = barHeight(kind, shape, phone)
  const top = topHeight(shape, phone)

  if (shape === "bare" || shape === "stack") {
    const own = shape === "stack" ? width : Math.round(Math.min(widthOf(height - bar - top), width))
    const video = { width: own, height: Math.max(LEAST_HEIGHT, heightOf(own)) }
    return { shape, phone, bar, top, video, companion: shape === "stack" ? width : 0, density: "roomy" }
  }

  const wide = Math.min(LEAST_COMPANION.large, Math.max(LEAST_COMPANION.wide, Math.round(width / 5)))
  const least = turned ? LEAST_COMPANION.turned : width >= 1240 ? wide : LEAST_COMPANION.narrow
  // The line over the video takes from its height, but in a turned phone, where it heads the companion.
  const over = turned ? 0 : top
  const own = Math.round(Math.min(widthOf(Math.max(LEAST_HEIGHT_BESIDE, height - bar - over)), width - least))
  const video = { width: own, height: heightOf(own) }
  const companion = Math.min(WIDEST_COMPANION, width - own)
  return { shape, phone, bar, top, video, companion, density: densityOf(video.height) }
}
