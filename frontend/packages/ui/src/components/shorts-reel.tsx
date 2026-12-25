import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowLeft, ChevronDown, ChevronUp, Volume2, VolumeX, X } from "lucide-react"
import { useLocaleText } from "@aov/ui/hooks/use-locale-text"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { libraryEmbedUrl, libraryThumbnail } from "@aov/ui/lib/video-library"
import "./shorts-reel.css"

/** How many Shorts before the end of what is loaded the next part is asked for. */
const AHEAD = 3
const SUBSCRIBE_ATTEMPTS = 8
/** YouTube's player states: not started, ended, playing, paused, buffering, cued. */
type PlayerState = -1 | 0 | 1 | 2 | 3 | 5
type Short = { id: string; title: string }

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
function ShortFrame({ short, muted, onMute }: { short: Short; muted: boolean; onMute: (muted: boolean) => void }) {
  const text = useLocaleText()
  const frame = useRef<HTMLIFrameElement>(null)
  const [state, setState] = useState<PlayerState | null>(null)
  // A Short that begins muted stays the same player when the sound comes on.
  const [quiet] = useState(muted)
  const source = `${libraryEmbedUrl({ id: short.id, form: "SHORT" })}&enablejsapi=1${quiet ? "&mute=1" : ""}&origin=${encodeURIComponent(window.location.origin)}`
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
      <div className="shorts-frame">
        <iframe
          ref={frame}
          className="shorts-video"
          src={source}
          title={short.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <button
          type="button"
          className="shorts-touch"
          data-passing={!started || undefined}
          aria-label={state === 1 ? text("Tạm dừng", "Pause") : text("Phát", "Play")}
          onClick={() => command(state === 1 ? "pauseVideo" : "playVideo")}
        />
      </div>
      {started && (
        <button
          type="button"
          className="shorts-round shorts-sound"
          aria-label={muted ? text("Bật tiếng", "Unmute") : text("Tắt tiếng", "Mute")}
          onClick={() => {
            command(muted ? "unMute" : "mute")
            onMute(!muted)
          }}
        >
          {muted ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
        </button>
      )}
    </>
  )
}

function ShortStill({ id }: { id: string }) {
  const [still, setStill] = useState<"tall" | "hq">("tall")
  return (
    <div className="shorts-frame">
      <img
        className="shorts-still"
        data-still={still}
        src={libraryThumbnail(id, still)}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setStill("hq")}
      />
    </div>
  )
}

/**
 * Shorts one after another, a screen each, as on YouTube: swipe or scroll to the next, ↑ and ↓ on a keyboard. It fills
 * the box it stands in, whose height it is told as `--shorts-room` (the window's unless told). A phone gets a bar with
 * the way back and `who` over the player and `about` under it; a wide screen a tall frame in the middle, both to its
 * left and the buttons to its right. Nothing of ours lies over the player. Only the Short in view has a player; the
 * rest are their pictures. Near the end of what is loaded `onMore` asks for the next part, and `onSelect` hears which
 * Short the reader came to. `onLeave` draws the way out, for a reel that stands over a page.
 */
export function ShortsReel<T extends Short>({
  shorts,
  openId,
  hasMore,
  onMore,
  onSelect,
  onLeave,
  who,
  about,
}: {
  shorts: readonly T[]
  openId: string
  hasMore: boolean
  onMore: () => void
  onSelect: (id: string) => void
  onLeave?: () => void
  /** Whose Short it is. */
  who: (short: T) => ReactNode
  /** What it is: its title and what else is said of it. */
  about: (short: T) => ReactNode
}) {
  const text = useLocaleText()
  const compact = usePageLayout() === "compact"
  // A dialog mounts its content after it opens, so the track is followed as state rather than read once.
  const [track, setTrack] = useState<HTMLDivElement | null>(null)
  const [muted, setMuted] = useState(false)
  const index = shorts.findIndex((short) => short.id === openId)
  // The Short whose player is mounted; it follows the address, which follows the scroll.
  const [placed, setPlaced] = useState(false)
  const slideOf = (id: string) => track?.querySelector<HTMLElement>(`[data-short="${CSS.escape(id)}"]`)

  // Opening scrolls straight to the chosen Short before anything plays.
  useEffect(() => {
    if (placed) return
    const slide = track?.querySelector<HTMLElement>(`[data-short="${CSS.escape(openId)}"]`)
    if (!track || !slide) return
    track.scrollTop = slide.offsetTop
    setPlaced(true)
  }, [openId, placed, track])

  useEffect(() => {
    if (!placed || !track || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((entry) => entry.isIntersecting)
        const id = seen && (seen.target as HTMLElement).dataset.short
        if (id && id !== openId) onSelect(id)
      },
      { root: track, threshold: 0.6 },
    )
    track.querySelectorAll("[data-short]").forEach((slide) => observer.observe(slide))
    return () => observer.disconnect()
  }, [placed, openId, onSelect, shorts.length, track])

  useEffect(() => {
    if (hasMore && index >= shorts.length - AHEAD) onMore()
  }, [hasMore, index, shorts.length, onMore])

  const step = (by: number) => {
    const target = shorts[index + by]
    if (target) slideOf(target.id)?.scrollIntoView({ block: "start", behavior: "smooth" })
  }

  useEffect(() => {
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

  return (
    <div className="shorts-reel">
      {onLeave && (
        <button
          type="button"
          className="shorts-round shorts-leave"
          data-kind={compact ? "back" : "close"}
          aria-label={compact ? text("Quay lại", "Back") : text("Đóng", "Close")}
          onClick={onLeave}
        >
          {compact ? <ArrowLeft size={22} aria-hidden="true" /> : <X size={22} aria-hidden="true" />}
        </button>
      )}
      <div ref={setTrack} className="shorts-track">
        {shorts.map((short, at) => (
          <section key={short.id} className="shorts-slide" data-short={short.id} aria-label={short.title}>
            {at === index && placed ? (
              <ShortFrame key={short.id} short={short} muted={muted} onMute={setMuted} />
            ) : (
              <ShortStill id={short.id} />
            )}
            <div className="shorts-who">{who(short)}</div>
            <div className="shorts-about">{about(short)}</div>
          </section>
        ))}
      </div>
      {!compact && (
        <div className="shorts-steps">
          <button
            type="button"
            className="shorts-round"
            disabled={index <= 0}
            aria-label={text("Short trước", "Previous Short")}
            onClick={() => step(-1)}
          >
            <ChevronUp size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="shorts-round"
            disabled={index >= shorts.length - 1}
            aria-label={text("Short tiếp theo", "Next Short")}
            onClick={() => step(1)}
          >
            <ChevronDown size={22} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
