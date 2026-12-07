import { STAFF_CUT, staffOf } from "./watch-bar.ts"
import type { BarCell, Chapter } from "./watch-types.ts"

/*
 * How the staff of a game zooms and pans. At a zoom of 1 the whole game lies along the view; more widens the plane it is
 * drawn on, of which the view shows a window `track` pixels wide, `pan` pixels in from the left of the plane.
 */

/** Pixels a second of a game takes for the marks of a lane to stand apart where they happened, by the size of the staff. */
export const READABLE = { wide: 0.6, phone: 0.55 } as const
/** Pixels a second takes at most: what was taken a few seconds apart in a fight stands apart. */
export const CLOSEST = 4
/** How much a press of a zoom button zooms. */
export const ZOOM_STEP = 1.6
/** Below this a game shows whole at first: what a zoom would gain is not worth a part of the game out of sight. */
const SNAP = 1.25

/** Pixels a game takes at `perSecond` pixels a second, with the cuts between its parts. */
const widthAt = (chapter: Chapter, perSecond: number) =>
  chapter.seconds * perSecond + Math.max(0, chapter.parts.length - 1) * STAFF_CUT

/**
 * How far a view of `track` pixels zooms into a game: at first, for its marks to stand apart, and at most. A game whose
 * play is not timed has nothing along it to look closer at.
 */
export function staffZooms(chapter: Chapter, track: number, readable: number): { first: number; most: number } {
  const timed = chapter.parts.some(({ kind }) => kind === "PLAY")
  if (track <= 0 || chapter.seconds <= 0 || !timed) return { first: 1, most: 1 }
  const most = Math.max(1, widthAt(chapter, CLOSEST) / track)
  const want = widthAt(chapter, readable) / track
  return { first: want < SNAP ? 1 : Math.min(most, want), most }
}

/** A pan kept on the plane, `long` pixels wide: from its left edge to where its right edge meets the right of the view. */
export const panInside = (pan: number, long: number, track: number) =>
  Math.min(Math.max(0, long - track), Math.max(0, pan))

/** Where a point of a staff stands in its game, in seconds of the story; between two parts, at the end of the first. */
export function storyAt({ parts }: BarCell, x: number): number {
  let at = parts[0]?.part.at ?? 0
  for (const { part, left, width } of parts) {
    if (x < left) break
    at = part.at + (width > 0 ? Math.min(1, (x - left) / width) : 0) * part.seconds
  }
  return at
}

/** Where a second of the story stands on a staff. */
export function storyX({ parts }: BarCell, at: number): number {
  const box = parts.find(({ part }) => at <= part.at + part.seconds) ?? parts.at(-1)
  if (!box) return 0
  const { part, left, width } = box
  return left + (part.seconds > 0 ? Math.min(1, Math.max(0, (at - part.at) / part.seconds)) : 0) * width
}

/**
 * The pan after a zoom from `from.zoom` to `zoom` that keeps the second of the game under `anchor`, pixels in from the
 * left of the view, where it was.
 */
export function zoomedPan(
  chapter: Chapter,
  track: number,
  from: { zoom: number; pan: number },
  zoom: number,
  anchor: number,
): number {
  const at = storyAt(staffOf(chapter, track * from.zoom), from.pan + anchor)
  return panInside(storyX(staffOf(chapter, track * zoom), at) - anchor, track * zoom, track)
}

/** The pan that keeps the place of the video, `x`, in sight: as it is while the place is, else with the place a third in. */
export function followedPan(x: number, pan: number, track: number, long: number): number {
  const margin = Math.min(40, track / 8)
  if (x >= pan + margin && x <= pan + track - margin) return pan
  return panInside(x - track / 3, long, track)
}

/** The pan that brings a point into sight, a little in from the edge it was past; as it is while the point is in sight. */
export function revealedPan(x: number, pan: number, track: number, long: number): number {
  const margin = Math.min(24, track / 8)
  if (x < pan + margin) return panInside(x - margin, long, track)
  if (x > pan + track - margin) return panInside(x - track + margin, long, track)
  return pan
}
