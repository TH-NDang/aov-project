import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import {
  compactViews,
  libraryEmbedUrl,
  libraryThumbnail,
  libraryWatchUrl,
  publishedAgo,
  type LibraryVideo,
} from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import { facesOf, type HeroFace } from "./use-hero-faces"
import "./shorts-player.css"

/** How many Shorts before the end of what is loaded the next part is asked for. */
const AHEAD = 3
const SUBSCRIBE_ATTEMPTS = 8
/** YouTube's player states: not started, ended, playing, paused, buffering, cued. */
type PlayerState = -1 | 0 | 1 | 2 | 3 | 5

/** Reads the state the YouTube player reports to the page, from either kind of message it sends. */
function playerState(data: unknown): PlayerState | null {
  if (typeof data !== "string") return null
  try {
    const message = JSON.parse(data) as { event?: string; info?: unknown }
    if (message.event === "onStateChange" && typeof message.info === "number") return message.info as PlayerState
    const info = message.info as { playerState?: unknown } | null | undefined
    if (message.event === "infoDelivery" && typeof info?.playerState === "number")
      return info.playerState as PlayerState
  } catch {
    // Other frames post their own messages; they are not the player's.
  }
  return null
}

/**
 * One Short playing. A layer over the middle of the player takes the reader's swipes and taps, so swiping moves between
 * Shorts as on YouTube and a tap pauses; the player's own bars at its top and bottom stay within reach. Until the player
 * has started the layer lets taps through: a phone that refuses to start it by itself then gets the tap on the
 * player's own button. The sound button sits outside the player, clear of YouTube's own buttons.
 */
function ShortFrame({ video }: { video: LibraryVideo }) {
  const text = useWikiText()
  const frame = useRef<HTMLIFrameElement>(null)
  const [state, setState] = useState<PlayerState | null>(null)
  const [muted, setMuted] = useState(false)
  const source = `${libraryEmbedUrl(video)}&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`
  const origin = new URL(source).origin
  const started = state !== null && state !== -1 && state !== 5

  useEffect(() => {
    const element = frame.current
    if (!element) return
    let timer: ReturnType<typeof setInterval> | undefined
    // The player ignores messages until its own script has started, so ask again until it answers.
    const subscribe = () => {
      let attempts = 0
      clearInterval(timer)
      timer = setInterval(() => {
        element.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), origin)
        if (++attempts >= SUBSCRIBE_ATTEMPTS) clearInterval(timer)
      }, 1000)
    }
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== element.contentWindow) return
      clearInterval(timer)
      const next = playerState(event.data)
      if (next !== null) setState(next)
    }
    element.addEventListener("load", subscribe)
    window.addEventListener("message", onMessage)
    return () => {
      clearInterval(timer)
      element.removeEventListener("load", subscribe)
      window.removeEventListener("message", onMessage)
    }
  }, [origin])

  const command = (func: string) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), origin)

  return (
    <>
      <div className="wiki-shorts-frame">
        <iframe
          ref={frame}
          className="wiki-shorts-video"
          src={source}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <button
          type="button"
          className="wiki-shorts-touch"
          data-passing={!started || undefined}
          aria-label={state === 1 ? text("Tạm dừng", "Pause") : text("Phát", "Play")}
          onClick={() => command(state === 1 ? "pauseVideo" : "playVideo")}
        />
      </div>
      {started && (
        <button
          type="button"
          className="wiki-shorts-sound"
          aria-label={muted ? text("Bật tiếng", "Unmute") : text("Tắt tiếng", "Mute")}
          onClick={() => {
            command(muted ? "unMute" : "mute")
            setMuted(!muted)
          }}
        >
          <WikiIcon name={muted ? "muted" : "sound"} size={20} />
        </button>
      )}
    </>
  )
}

function ShortStill({ video }: { video: LibraryVideo }) {
  const [still, setStill] = useState<"tall" | "hq">("tall")
  return (
    <div className="wiki-shorts-frame">
      <img
        className="wiki-shorts-still"
        data-still={still}
        src={libraryThumbnail(video.id, still)}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setStill("hq")}
      />
    </div>
  )
}

/**
 * What a Short is: its title, its channel, when it went up, its views and the heroes it names. It sits beside the
 * player on a wide screen and under it on a phone, never over it: YouTube keeps its own bars inside the player.
 */
function ShortCaption({ video, faces }: { video: LibraryVideo; faces: HeroFace[] }) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const views = compactViews(video.viewCount, locale)
  return (
    <div className="wiki-shorts-caption">
      <span className="wiki-shorts-channel">
        {video.channel.avatarUrl && <img src={video.channel.avatarUrl} alt="" loading="lazy" />}
        <a href={video.channel.url} target="_blank" rel="noreferrer">
          {video.channel.title}
        </a>
      </span>
      <p className="wiki-shorts-title">{video.title}</p>
      <span className="wiki-shorts-meta">
        {views && <span>{views}</span>}
        <span>{publishedAgo(video.publishedAt, locale)}</span>
        <a href={libraryWatchUrl(video)} target="_blank" rel="noreferrer">
          YouTube <WikiIcon name="external" size={12} />
        </a>
      </span>
      {faces.length > 0 && (
        <span className="wiki-shorts-heroes" aria-label={text("Tướng trong video", "Heroes in this video")}>
          {faces.map((face) => (
            <Link key={face.id} to={href(`/hero/${face.code}`)}>
              {face.head && <img src={face.head} alt="" />}
              {face.name}
            </Link>
          ))}
        </span>
      )}
    </div>
  )
}

/**
 * Shorts one after another, a screen each, as on YouTube: swipe or scroll to the next, ↑ and ↓ on a keyboard. Phones get
 * the whole screen, a bar with the way back over the player and the caption under it; wide screens a tall frame in the
 * middle, the caption to its left and buttons to its right. Only the Short in view has a player; the rest are their
 * pictures. Near the end of what is loaded `onMore` asks for the next part.
 */
export function ShortsPlayer({
  shorts,
  openId,
  faces,
  hasMore,
  onMore,
  onSelect,
  onClose,
}: {
  shorts: readonly LibraryVideo[]
  openId: string | null
  faces: Map<string, HeroFace>
  hasMore: boolean
  onMore: () => void
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  // The dialog mounts its content after it opens, so the track is followed as state rather than read once.
  const [track, setTrack] = useState<HTMLDivElement | null>(null)
  const open = !!openId && shorts.some((video) => video.id === openId)
  const index = shorts.findIndex((video) => video.id === openId)
  // The Short whose player is mounted; it follows the address, which follows the scroll.
  const [placed, setPlaced] = useState(false)

  // Opening scrolls straight to the chosen Short before anything plays.
  useEffect(() => {
    if (!open) {
      setPlaced(false)
      return
    }
    if (placed) return
    const slide = track?.querySelector<HTMLElement>(`[data-short="${CSS.escape(openId!)}"]`)
    if (!slide) return
    slide.scrollIntoView({ block: "start" })
    setPlaced(true)
  }, [open, openId, placed, track])

  useEffect(() => {
    const root = track
    if (!open || !placed || !root || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((entry) => entry.isIntersecting)
        const id = seen && (seen.target as HTMLElement).dataset.short
        if (id && id !== openId) onSelect(id)
      },
      { root, threshold: 0.6 },
    )
    root.querySelectorAll("[data-short]").forEach((slide) => observer.observe(slide))
    return () => observer.disconnect()
  }, [open, placed, openId, onSelect, shorts.length, track])

  useEffect(() => {
    if (open && hasMore && index >= shorts.length - AHEAD) onMore()
  }, [open, hasMore, index, shorts.length, onMore])

  const step = (by: number) => {
    const target = shorts[index + by]
    if (!target) return
    track
      ?.querySelector(`[data-short="${CSS.escape(target.id)}"]`)
      ?.scrollIntoView({ block: "start", behavior: "smooth" })
  }

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      const by =
        event.key === "ArrowDown" || event.key === "j" ? 1 : event.key === "ArrowUp" || event.key === "k" ? -1 : 0
      if (!by) return
      event.preventDefault()
      step(by)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const current = index >= 0 ? shorts[index] : undefined
  return (
    <Dialog open={open} mobileDrawer={false} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="wiki-shorts" showCloseButton={false}>
        <DialogTitle className="sr-only">{current?.title ?? "Shorts"}</DialogTitle>
        <DialogDescription className="sr-only">
          {text("Vuốt lên hoặc xuống để xem Shorts khác.", "Swipe up or down for other Shorts.")}
        </DialogDescription>
        <button
          type="button"
          className="wiki-shorts-leave"
          data-kind={compact ? "back" : "close"}
          aria-label={compact ? text("Quay lại", "Back") : text("Đóng", "Close")}
          onClick={onClose}
        >
          <WikiIcon name={compact ? "back" : "close"} size={22} weight="bold" />
        </button>
        <div ref={setTrack} className="wiki-shorts-track">
          {shorts.map((video, at) => (
            <section key={video.id} className="wiki-shorts-slide" data-short={video.id} aria-label={video.title}>
              {at === index && placed ? <ShortFrame key={video.id} video={video} /> : <ShortStill video={video} />}
              <ShortCaption video={video} faces={facesOf(faces, video.heroIds)} />
            </section>
          ))}
        </div>
        {!compact && (
          <div className="wiki-shorts-steps">
            <button
              type="button"
              disabled={index <= 0}
              aria-label={text("Short trước", "Previous Short")}
              onClick={() => step(-1)}
            >
              <WikiIcon name="up" size={22} />
            </button>
            <button
              type="button"
              disabled={index >= shorts.length - 1}
              aria-label={text("Short tiếp theo", "Next Short")}
              onClick={() => step(1)}
            >
              <WikiIcon name="down" size={22} />
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
