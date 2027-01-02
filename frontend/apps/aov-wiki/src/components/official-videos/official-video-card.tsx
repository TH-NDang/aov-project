import { useState, type SyntheticEvent } from "react"
import {
  clockLength,
  compactViews,
  gameOfHero,
  libraryCategoryName,
  libraryThumbnail,
  libraryTitle,
  publishedAgo,
  type LibraryVideo,
} from "@aov/ui/lib/video-library"
import { playerViewTitle } from "@aov/ui/lib/player-view"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { OutdatedMark } from "../videos/outdated-mark"
import { WikiIcon } from "../wiki-icon"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import type { HeroFace } from "./use-hero-faces"
import "./official-video-card.css"

/** At most this many hero faces sit on a picture; more would cover it. */
const FACES = 3

function Faces({ faces }: { faces: HeroFace[] }) {
  if (!faces.length) return null
  const drawn = faces.filter((face) => face.head)
  return (
    <span className="wiki-ov-faces" aria-hidden="true">
      {drawn.slice(0, FACES).map((face) => (
        <img key={face.id} src={face.head!} alt="" loading="lazy" decoding="async" />
      ))}
      {drawn.length > FACES && <span>+{drawn.length - FACES}</span>}
    </span>
  )
}

/** The grey picture YouTube answers with, as a 404, for a still a video does not have. */
const MISSING_STILL_WIDTH = 120

/**
 * A long video: the wide still with its length and the heroes it names, then the title and a line of where it is from.
 * One that follows a player through a match is named by both, in the reader's language, over the channel's own title.
 * `showCategory` labels it in a list that mixes categories. As a `row` it is a line of a list on a phone: the still on
 * the left, the words beside it.
 */
export function OfficialVideoCard({
  video,
  faces,
  about,
  showCategory,
  label,
  outdated,
  large,
  layout = "card",
  onOpen,
}: {
  video: LibraryVideo
  faces: HeroFace[]
  /** The heroes the list is about: a video of several games says which game is theirs, in place of the category. */
  about?: readonly string[]
  showCategory?: boolean
  /** A label of the list's own on the still, such as what a battle pass video shows; it replaces the category. */
  label?: string
  /** The video shows its hero as it no longer is; the mark of that replaces the category too. */
  outdated?: boolean
  /** The card that leads a shelf, its title larger. */
  large?: boolean
  layout?: "card" | "row"
  onOpen: (video: LibraryVideo) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const views = compactViews(video.viewCount, locale)
  const length = clockLength(video.durationSeconds)
  const game = about && gameOfHero(video, about)
  const from = game && clockLength(game.seconds)
  const words =
    label ??
    (game && from
      ? text(`Ván ${game.number}, từ ${from}`, `Game ${game.number}, from ${from}`)
      : showCategory && libraryCategoryName(video.category, locale))
  const named = playerViewTitle(video, locale)
  const channels = new Set(video.versions.map((version) => version.channel.id)).size
  return (
    <button
      type="button"
      className="wiki-ov-card"
      data-size={large ? "large" : undefined}
      data-layout={layout}
      data-video-card={video.id}
      onClick={() => onOpen(video)}
    >
      <span className="wiki-ov-card-still">
        <img src={libraryThumbnail(video.id, large ? "hq" : "mq")} alt="" loading="lazy" decoding="async" />
        {(outdated || words) && <span className="wiki-ov-card-kind">{outdated ? <OutdatedMark /> : words}</span>}
        {length && <span className="wiki-ov-card-length">{length}</span>}
        <Faces faces={faces} />
        <span className="wiki-ov-card-play" aria-hidden="true">
          <WikiIcon name="play" size={18} />
        </span>
      </span>
      <span className="wiki-ov-card-title">{named ?? libraryTitle(video)}</span>
      <span className="wiki-ov-card-meta">
        {named && (
          <span className="wiki-ov-card-own" lang={video.channel.locale}>
            {libraryTitle(video)}
          </span>
        )}
        <span className="wiki-ov-card-channel">
          <span>{video.channel.title}</span>
          {channels > 0 && (
            <small>{text(`+${channels} kênh`, `+${channels} ${channels === 1 ? "channel" : "channels"}`)}</small>
          )}
        </span>
        <MetaFacts
          oneLine
          facts={[
            views && { key: "views", value: views, icon: <WikiIcon name="play" size={14} /> },
            { key: "when", value: publishedAgo(video.publishedAt, locale), icon: <WikiIcon name="clock" size={14} /> },
          ]}
        />
      </span>
    </button>
  )
}

/** A Short: its tall still, with the title and views written over the bottom of it. */
export function OfficialShortCard({
  video,
  faces,
  outdated,
  onOpen,
}: {
  video: LibraryVideo
  faces: HeroFace[]
  /** The Short shows its hero as it no longer is. */
  outdated?: boolean
  onOpen: (video: LibraryVideo) => void
}) {
  const { locale } = useWikiContext()
  const [still, setStill] = useState<"tall" | "hq">("tall")
  const views = compactViews(video.viewCount, locale)
  // YouTube draws its grey placeholder for a Short without a tall still, so the picture loads instead of failing.
  const checkStill = (event: SyntheticEvent<HTMLImageElement>) => {
    if (still === "tall" && event.currentTarget.naturalWidth <= MISSING_STILL_WIDTH) setStill("hq")
  }
  return (
    <button type="button" className="wiki-ov-short" data-video-card={video.id} onClick={() => onOpen(video)}>
      <img
        src={libraryThumbnail(video.id, still)}
        alt=""
        loading="lazy"
        decoding="async"
        data-still={still}
        // A Short without a tall still of its own shows the wide one, cut to its middle.
        onLoad={checkStill}
        onError={() => setStill("hq")}
      />
      <Faces faces={faces} />
      <span className="wiki-ov-short-text">
        {outdated && (
          <span className="wiki-ov-short-old">
            <OutdatedMark />
          </span>
        )}
        <span className="wiki-ov-short-title">{playerViewTitle(video, locale) ?? libraryTitle(video)}</span>
        {views && <span className="wiki-ov-short-views">{views}</span>}
      </span>
    </button>
  )
}
