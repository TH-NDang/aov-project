import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../../components/wiki-icon"
import { driftFix, type ClipReading } from "./term-clip-model"
import { ClipCaption, ClipPace, ClipPicture, type ClipHalf } from "./term-clip-parts"
import "./term-clip-view.css"

const HALVES: ClipHalf[] = ["left", "right"]

/** Keeps the second picture of a comparison at the same moment as the first: they are two players of one file. */
function useKeptTogether(first: RefObject<HTMLVideoElement | null>, second: RefObject<HTMLVideoElement | null>) {
  useEffect(() => {
    const leader = first.current
    if (!leader) return
    const follow = () => {
      const follower = second.current
      if (!follower || follower.readyState < HTMLMediaElement.HAVE_METADATA) return
      const moment = driftFix(leader.currentTime, follower.currentTime, leader.duration)
      if (moment !== undefined) follower.currentTime = moment
    }
    const moments = ["timeupdate", "playing", "pause"] as const
    moments.forEach((name) => leader.addEventListener(name, follow))
    return () => moments.forEach((name) => leader.removeEventListener(name, follow))
  })
}

/**
 * The clip at a useful size. On a wide screen the two pictures of a comparison stand side by side as filmed; on a phone
 * they stand one over the other, each as wide as the screen with its own caption. Pressing the picture stops the clip.
 */
function ClipStage({ clip, still }: { clip: ClipReading; still: boolean }) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const [paused, setPaused] = useState(still)
  // With reduced motion the clip waits for the reader, and is not loaded before.
  const [started, setStarted] = useState(!still)
  const first = useRef<HTMLVideoElement>(null)
  const second = useRef<HTMLVideoElement>(null)
  useKeptTogether(first, second)

  const picture = (video: RefObject<HTMLVideoElement | null>, half?: ClipHalf) => (
    <button
      type="button"
      className="wiki-term-view-picture"
      aria-label={paused ? text("Phát", "Play") : text("Dừng", "Pause")}
      onClick={() => {
        setStarted(true)
        setPaused(!paused)
      }}
    >
      <ClipPicture clip={clip} half={half} on={started} paused={paused} frameWidth={1536} video={video} />
      {half !== "right" && <ClipPace speed={clip.speed} />}
      {paused && (
        <span className="wiki-term-view-play" aria-hidden="true">
          <WikiIcon name="play" size={26} />
        </span>
      )}
    </button>
  )

  if (compact && clip.sides.length > 1)
    return (
      <div className="wiki-term-view-stage">
        {clip.sides.map((side, position) => (
          <figure key={position}>
            {picture(position ? second : first, HALVES[position])}
            <figcaption>
              <ClipCaption side={side} />
            </figcaption>
          </figure>
        ))}
      </div>
    )
  return (
    <figure className="wiki-term-view-stage">
      {picture(first)}
      <figcaption>
        {clip.sides.map((side, position) => (
          <ClipCaption key={position} side={side} />
        ))}
      </figcaption>
    </figure>
  )
}

/** What opens from a term's clip: a dialog on a wide screen, a drawer on a phone. */
export function TermClipView({
  clip,
  name,
  color,
  still,
}: {
  clip: ClipReading
  name: string
  color?: string
  /** The reader asked for reduced motion, so the clip opens on its still. */
  still: boolean
}) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  return (
    <DialogContent
      className="wiki-term-view"
      data-single={clip.sides.length === 1 ? "" : undefined}
      style={color ? ({ "--term-color": color } as CSSProperties) : undefined}
      showCloseButton={false}
    >
      <div className="wiki-term-view-head">
        <DialogTitle>{name}</DialogTitle>
        {!compact && (
          <DialogClose className="wiki-term-view-close" aria-label={text("Đóng", "Close")}>
            <WikiIcon name="close" size={18} />
          </DialogClose>
        )}
      </div>
      <DialogDescription className="sr-only">
        {text("Clip quay trong game, không có tiếng.", "A silent clip from the game.")}
      </DialogDescription>
      <ClipStage clip={clip} still={still} />
    </DialogContent>
  )
}
