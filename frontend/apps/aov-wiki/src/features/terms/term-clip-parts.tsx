import { useEffect, useRef, useState, type RefObject } from "react"
import { useWikiText } from "../../context/wiki-context"
import { WikiImage } from "../../components/wiki-image"
import { clipPace, type ClipReading } from "./term-clip-model"
import type { TermClipSide } from "./term-clips-api"
import "./term-clip-parts.css"

/** Which half of a comparison a picture shows; the whole clip without one. */
export type ClipHalf = "left" | "right"

/** The dark line a file holds between the two pictures of a comparison, in its own pixels. */
const DIVIDER = 8

/** The clip over its still: seen once it really plays, so the still stays while it loads or when it cannot. */
function ClipVideo({
  src,
  paused,
  video,
}: {
  src: string
  paused: boolean
  video?: RefObject<HTMLVideoElement | null>
}) {
  const own = useRef<HTMLVideoElement>(null)
  const element = video ?? own
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (paused) element.current?.pause()
    // The browser may refuse to play, in power saving for example; the still then stays.
    else void element.current?.play().catch(() => undefined)
  }, [element, paused])
  return (
    <video
      ref={element}
      className="wiki-term-clip-video"
      data-seen={seen || undefined}
      src={src}
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      onPlaying={() => setSeen(true)}
    />
  )
}

/** A clip's picture: its still, and the clip itself over it while it is `on`. */
export function ClipPicture({
  clip,
  half,
  on,
  paused = false,
  frameWidth,
  video,
}: {
  clip: ClipReading
  half?: ClipHalf
  on: boolean
  paused?: boolean
  /** The widest the whole clip is drawn, in CSS pixels, both halves counted. */
  frameWidth: number
  video?: RefObject<HTMLVideoElement | null>
}) {
  const width = half ? (clip.width - DIVIDER) / 2 : clip.width
  return (
    <span className="wiki-term-clip-picture" data-half={half} style={{ aspectRatio: `${width} / ${clip.height}` }}>
      <WikiImage className="wiki-term-clip-still" src={clip.still} alt="" frameWidth={frameWidth} />
      {on && <ClipVideo src={clip.video} paused={paused} video={video} />}
    </span>
  )
}

/** Says on the picture that the clip does not run at the game's speed. */
export function ClipPace({ speed }: { speed: number }) {
  const text = useWikiText()
  const pace = clipPace(speed)
  if (!pace) return null
  return (
    <span className="wiki-term-clip-pace">
      {pace === "fast"
        ? text(`Tua nhanh ${speed} lần`, `Sped up ${speed} times`)
        : text("Phát chậm lại", "Slowed down")}
    </span>
  )
}

/** What a picture shows and the figure to read from it. */
export function ClipCaption({ side }: { side: TermClipSide }) {
  return (
    <span className="wiki-term-clip-caption">
      <b>{side.title}</b>
      {side.detail && <small>{side.detail}</small>}
      <span className="wiki-term-clip-figure">
        <strong>{side.value}</strong>
        {side.unit && <small>{side.unit}</small>}
      </span>
    </span>
  )
}
