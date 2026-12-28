import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { music } from "../../../components/music-session"
import { PictureViewer } from "../../../components/picture-viewer"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { watch } from "../../../components/watch-session"
import { imageGrid, playerSource, videoEmbed, videoPoster, type VideoEmbed } from "../../../lib/post-media-model"
import "./post-media.css"

/** How much of a video must be on screen before it starts by itself. */
const ON_SCREEN = 0.6

/**
 * The videos on screen enough to play, by how much of each shows. Only the one most in view plays by itself, so two
 * videos that meet on a screen never sound or move at once; at a tie the one that came into view first keeps playing.
 */
const inView = new Map<object, number>()
const watchers = new Set<() => void>()
let leading: object | null = null
function reportView(video: object, ratio: number) {
  if (ratio >= ON_SCREEN) inView.set(video, ratio)
  else inView.delete(video)
  let best: object | null = null
  let most = 0
  for (const [key, shown] of inView)
    if (shown > most) {
      best = key
      most = shown
    }
  if (best === leading) return
  leading = best
  watchers.forEach((watcher) => watcher())
}
function watchLeading(watcher: () => void) {
  watchers.add(watcher)
  return () => {
    watchers.delete(watcher)
  }
}
const leadingVideo = () => leading

/**
 * A post's video. A YouTube video starts by itself without sound once most of it is on screen and no other video shows
 * more, and goes back to its picture when it leaves, so only the video being looked at plays and a feed of videos stays
 * light. The reader turns
 * the sound on in the player, or presses the picture to play with sound; a reader who asks for less motion gets the
 * picture with its play mark only. Other platforms get a card that opens the video in a new tab. `title` names the
 * video for assistive technology; the post shows it as its heading. `onPlay` hears of the reader pressing it.
 */
export function PostVideo({ url, title, onPlay }: { url: string; title: string; onPlay?: () => void }) {
  const { text } = useStreamLocale()
  const [playing, setPlaying] = useState(false)
  const [self] = useState(() => ({}))
  const onScreen = useSyncExternalStore(watchLeading, leadingVideo) === self
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  // The pressed poster gives way to the player; keyboard focus moves into it.
  useEffect(() => {
    if (playing) frame.current?.focus()
  }, [playing])
  useEffect(() => {
    const element = box.current
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!element || still || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      ([entry]) => reportView(self, entry?.isIntersecting ? entry.intersectionRatio : 0),
      { threshold: [0, ON_SCREEN, 0.7, 0.8, 0.9, 1] },
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      reportView(self, 0)
    }
  }, [self])
  const embed = videoEmbed(url)
  if (!embed) return null
  if (embed.kind === "youtube")
    return (
      <div ref={box} className="cp-post-video">
        {playing || onScreen ? (
          <iframe
            ref={frame}
            src={playerSource(embed, !playing)}
            title={title}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            className="cp-video-poster"
            aria-label={text(`Phát video: ${title}`, `Play video: ${title}`)}
            onClick={() => {
              watch.pause()
              music.yieldTo()
              setPlaying(true)
              onPlay?.()
            }}
          >
            <Poster embed={embed} />
            <span className="cp-video-play" aria-hidden="true">
              <StreamIcon name="play" size={24} />
            </span>
            <span className="cp-video-source" aria-hidden="true">
              YouTube
            </span>
          </button>
        )}
      </div>
    )
  return (
    <a className="cp-post-video-link" href={embed.href} target="_blank" rel="noreferrer" onClick={onPlay}>
      <span className="cp-post-video-play" aria-hidden="true">
        <StreamIcon name="play" size={20} />
      </span>
      <span>
        <strong>{text(`Xem video trên ${embed.platform}`, `Watch the video on ${embed.platform}`)}</strong>
        <small>{embed.href}</small>
      </span>
      <StreamIcon name="external" size={14} />
    </a>
  )
}

/** The sharp picture of a video. YouTube answers one it does not have with a 120px blank, which the safe one replaces. */
function Poster({ embed }: { embed: VideoEmbed }) {
  const [size, setSize] = useState<"hq720" | "hqdefault">("hq720")
  return (
    <img
      src={videoPoster(embed, size)!}
      alt=""
      loading="lazy"
      decoding="async"
      onLoad={(event) => size === "hq720" && event.currentTarget.naturalWidth <= 120 && setSize("hqdefault")}
      onError={() => setSize("hqdefault")}
    />
  )
}

/**
 * Up to three pictures: one whole, two side by side, or the first large with the others in a column beside it. When
 * the post carries more, the last one says how many more ("+1"); the viewer pages through all of them. A post on its
 * own page shows `all` of them, one under another; `onOpen` takes a tap to that page instead of the viewer, and
 * `onView` hears of the viewer opening.
 */
export function PostImages({
  urls,
  alt,
  all = false,
  onOpen,
  onView,
}: {
  urls: string[]
  alt: string
  all?: boolean
  onOpen?: () => void
  onView?: () => void
}) {
  const { text } = useStreamLocale()
  const [viewing, setViewing] = useState<number | null>(null)
  const { shown, more } = all ? { shown: urls, more: 0 } : imageGrid(urls)
  if (!shown.length) return null
  return (
    <div className="cp-post-images" data-count={all ? undefined : shown.length} data-all={all || undefined}>
      {shown.map((url, index) => {
        const last = more > 0 && index === shown.length - 1
        return (
          <button
            key={`${url}-${index}`}
            type="button"
            aria-label={
              last
                ? text(`Xem ảnh ${index + 1} và ${more} ảnh nữa`, `View image ${index + 1} and ${more} more`)
                : text(`Xem ảnh ${index + 1} trong ${urls.length}`, `View image ${index + 1} of ${urls.length}`)
            }
            onClick={() => {
              if (onOpen) return onOpen()
              setViewing(index)
              onView?.()
            }}
          >
            <img src={url} alt={text(`${alt} · ảnh ${index + 1}`, `${alt} · image ${index + 1}`)} loading="lazy" />
            {last && (
              <span className="cp-post-images-more" aria-hidden="true">
                +{more}
              </span>
            )}
          </button>
        )
      })}
      {viewing != null && <PictureViewer urls={urls} alt={alt} at={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}
