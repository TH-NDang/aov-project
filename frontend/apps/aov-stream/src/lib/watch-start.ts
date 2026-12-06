import { firstOf } from "./watch-follow.ts"
import { resumeOf, type WatchStop } from "./watch-memory.ts"
import type { WatchView } from "./watch-store.ts"
import type { KeptLength, WatchLength, WatchMatch, WatchTarget } from "./watch-types.ts"

/**
 * Where the video of a match stands as its page opens. The match that is open goes on where it is. Otherwise a stream
 * that is on is joined at its live edge, a place the address names comes first, a length that was asked for begins in
 * it, then the reader goes on where they stopped, and a first visit begins the match in the length chosen last. Null
 * where there is nothing to play.
 */
export function openingOf(
  match: WatchMatch,
  now: {
    view: Pick<WatchView, "match" | "player" | "video" | "second" | "length">
    stop: WatchStop | null
    address: WatchTarget | null
    /** The length that was asked for, and the one chosen last. */
    asked: WatchLength | undefined
    kept: KeptLength
  },
): { target: WatchTarget; length: WatchLength } | null {
  const { view, stop, address, asked, kept } = now
  const { player, video, second } = view
  if (!address && video && view.match?.seriesId === match.seriesId && player !== "CLOSED")
    return { target: { video, second }, length: view.length }
  const { story, cuts } = match
  if (story.level === "NONE") return null
  // Without a second a live stream plays its live edge.
  if (match.live && story.level !== "TIMED")
    return { target: { video: story.videos.at(-1)!, second: 0 }, length: "all" }
  const length: KeptLength = kept === "all" || cuts[kept].offered ? kept : "whole"
  const first = firstOf(story, cuts, length)
  if (!first) return null
  if (address) return { target: address, length }
  // What is on now is joined, in whatever length the match before it was watched.
  if (asked && (asked === "all" || cuts[asked].offered)) {
    const target = firstOf(story, cuts, asked)
    if (target) return { target, length: asked }
  }
  const resume = resumeOf(match, stop)
  if (resume) return { target: { video: resume.video, second: resume.second }, length: resume.length }
  return { target: first, length }
}
