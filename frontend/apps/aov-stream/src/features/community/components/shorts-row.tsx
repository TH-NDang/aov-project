import { useState } from "react"
import { Link } from "react-router"
import type { FeedVideo } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { libraryThumbnail } from "@aov/ui/lib/video-library"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { videoPath, type ShortsList } from "../../../lib/video-paths"
import { compactCount } from "../model/channel-model"
import { feedVideoTitle } from "../model/feed-video"
import "./shorts-row.css"

/** Shorts drawn side by side: what a wide column holds, and what a phone's row swipes through. */
const WIDE = 5
const FEW = 3
const PHONE = 12

/**
 * The newest Shorts side by side; each opens the list that swipes, from it on. `about` keeps that list to the Shorts
 * about one subject; `few` fits them in a narrow column. `shorts` is undefined while they are read, which holds their
 * place.
 */
export function ShortsRow({
  shorts,
  about,
  few = false,
}: {
  shorts: readonly FeedVideo[] | undefined
  about?: string
  few?: boolean
}) {
  const compact = usePageLayout() === "compact"
  const across = few ? FEW : WIDE
  const shown = shorts?.slice(0, compact ? PHONE : across)
  return (
    <ul className="sr" data-few={few || undefined}>
      {shown
        ? shown.map((video) => (
            <li key={video.id}>
              <ShortTile video={video} list={{ about }} />
            </li>
          ))
        : Array.from({ length: across }, (_, at) => (
            <li key={at} aria-hidden="true">
              <span className="hub-skeleton sr-picture" />
            </li>
          ))}
    </ul>
  )
}

/** A Short: its tall still and its title. It opens the `list` that swipes, from it on. */
export function ShortTile({ video, list }: { video: FeedVideo; list?: ShortsList }) {
  const { text, languageTag } = useStreamLocale()
  // A Short has a tall still of its own, which some uploads lack.
  const [still, setStill] = useState<"tall" | "hq">("tall")
  const title = feedVideoTitle(video)
  return (
    <Link className="sr-tile" to={videoPath(video, list)}>
      <span className="sr-picture">
        <img
          src={libraryThumbnail(video.id, still)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setStill("hq")}
        />
        {video.viewCount != null && (
          <span className="sr-views">
            <StreamIcon name="eye" size={12} />
            <span className="sr-only">{text("Lượt xem", "Views")}</span>
            {compactCount(video.viewCount, languageTag)}
          </span>
        )}
      </span>
      <span className="sr-title">{title}</span>
    </Link>
  )
}
