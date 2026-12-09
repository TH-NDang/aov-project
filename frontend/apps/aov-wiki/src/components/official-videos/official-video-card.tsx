import { useState } from "react"
import {
  clockLength,
  compactViews,
  libraryCategoryName,
  libraryThumbnail,
  publishedAgo,
  type LibraryVideo,
} from "@aov/ui/lib/video-library"
import { useWikiContext } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import type { HeroFace } from "./use-hero-faces"
import "./official-video-card.css"

/** At most this many hero faces sit on a picture; more would cover it. */
const FACES = 3

function Faces({ faces }: { faces: HeroFace[] }) {
  if (!faces.length) return null
  return (
    <span className="wiki-ov-faces" aria-hidden="true">
      {faces
        .slice(0, FACES)
        .map((face) =>
          face.head ? <img key={face.id} src={face.head} alt="" loading="lazy" decoding="async" /> : null,
        )}
    </span>
  )
}

/**
 * A long video: the wide still with its length and the heroes it names, then the title and a line of where it is from.
 * `showCategory` labels it in a list that mixes categories.
 */
export function OfficialVideoCard({
  video,
  faces,
  showCategory,
  label,
  large,
  onOpen,
}: {
  video: LibraryVideo
  faces: HeroFace[]
  showCategory?: boolean
  /** A label of the list's own on the still, such as what a battle pass video shows; it replaces the category. */
  label?: string
  /** The card that leads a shelf, its title larger. */
  large?: boolean
  onOpen: (video: LibraryVideo) => void
}) {
  const { locale } = useWikiContext()
  const views = compactViews(video.viewCount, locale)
  const length = clockLength(video.durationSeconds)
  return (
    <button
      type="button"
      className="wiki-ov-card"
      data-size={large ? "large" : undefined}
      data-video-card={video.id}
      onClick={() => onOpen(video)}
    >
      <span className="wiki-ov-card-still">
        <img src={libraryThumbnail(video.id, "mq")} alt="" loading="lazy" decoding="async" />
        {(label || showCategory) && (
          <span className="wiki-ov-card-kind">{label ?? libraryCategoryName(video.category, locale)}</span>
        )}
        {length && <span className="wiki-ov-card-length">{length}</span>}
        <Faces faces={faces} />
        <span className="wiki-ov-card-play" aria-hidden="true">
          <WikiIcon name="play" size={18} />
        </span>
      </span>
      <span className="wiki-ov-card-title">{video.title}</span>
      <span className="wiki-ov-card-meta">
        <span className="wiki-ov-card-channel">{video.channel.title}</span>
        <span className="wiki-ov-card-reach">
          {views && <span>{views}</span>}
          <span>{publishedAgo(video.publishedAt, locale)}</span>
        </span>
      </span>
    </button>
  )
}

/** A Short: its tall still, with the title and views written over the bottom of it. */
export function OfficialShortCard({
  video,
  faces,
  onOpen,
}: {
  video: LibraryVideo
  faces: HeroFace[]
  onOpen: (video: LibraryVideo) => void
}) {
  const { locale } = useWikiContext()
  const [still, setStill] = useState<"tall" | "hq">("tall")
  const views = compactViews(video.viewCount, locale)
  return (
    <button type="button" className="wiki-ov-short" data-video-card={video.id} onClick={() => onOpen(video)}>
      <img
        src={libraryThumbnail(video.id, still)}
        alt=""
        loading="lazy"
        decoding="async"
        data-still={still}
        // A Short without a tall still of its own shows the wide one, cut to its middle.
        onError={() => setStill("hq")}
      />
      <Faces faces={faces} />
      <span className="wiki-ov-short-text">
        <span className="wiki-ov-short-title">{video.title}</span>
        {views && <span className="wiki-ov-short-views">{views}</span>}
      </span>
    </button>
  )
}
