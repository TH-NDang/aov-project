import type { FeedVideo } from "@aov/community-contracts"
import type { ShortsList } from "../../../lib/video-paths"
import { ShortTile } from "./shorts-row"
import { VideoCard } from "./video-card"
import "./video-grid.css"

/** Videos in rows of as many cards as fit; `by` names the channel of each where the list has several. */
export function VideoGrid({ videos, by = false }: { videos: readonly FeedVideo[]; by?: boolean }) {
  return (
    <ul className="vg">
      {videos.map((video) => (
        <li key={video.id}>
          <VideoCard video={video} by={by} />
        </li>
      ))}
    </ul>
  )
}

/** Shorts in rows of tall tiles; each opens the `list` that swipes, from it on. */
export function ShortsGrid({ shorts, list }: { shorts: readonly FeedVideo[]; list?: ShortsList }) {
  return (
    <ul className="vg" data-tall="">
      {shorts.map((video) => (
        <li key={video.id}>
          <ShortTile video={video} list={list} />
        </li>
      ))}
    </ul>
  )
}

/** The place of a grid while its first part is read. */
export function GridGhost({ tall = false, label }: { tall?: boolean; label: string }) {
  return (
    <div className="vg" data-tall={tall || undefined} role="status" aria-label={label}>
      {Array.from({ length: 12 }, (_, at) => (
        <span key={at} className="hub-skeleton vg-ghost" />
      ))}
    </div>
  )
}
