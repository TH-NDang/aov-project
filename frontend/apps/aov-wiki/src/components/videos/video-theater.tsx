import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { ValueReveal } from "@aov/ui/components/value-reveal"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { publishedAgo } from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import { scrollFade } from "../scroll-fade"
import { OutdatedMark } from "./outdated-mark"
import { OUTDATED_NAME } from "./outdated-videos"
import { VideoPlayer, VideoThumbnail } from "./video-player"
import {
  formatDuration,
  kindGroups,
  neighbours,
  partAt,
  providerName,
  purposeLabel,
  videoPlayback,
  videoWatchUrl,
  type PublicVideo,
  type VideoPart,
} from "./video-model"
// The player and the stills are drawn by the galleries' sheet, which a page may not have loaded before the theater.
import "./subject-videos.css"
import "./video-theater.css"

const AUTO_NEXT_KEY = "wiki-video-auto-next"
const PUBLISHED_DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

function useAutoNext() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(AUTO_NEXT_KEY) !== "off"
    } catch {
      return true
    }
  })
  const update = (next: boolean) => {
    setEnabled(next)
    try {
      localStorage.setItem(AUTO_NEXT_KEY, next ? "on" : "off")
    } catch {
      // Private browsing can refuse storage; the choice then lasts until the page closes.
    }
  }
  return [enabled, update] as const
}

/** When a video went up, told as a video site tells it ("2 weeks ago"); pointing at it or a tap gives the date. */
function Published({ day, at, locale }: { day: string; at?: string | null; locale: string }) {
  if (at) return <LocalTime value={at} label={() => publishedAgo(at, locale)} locale={locale} />
  const date = formatCalendarDate(day, PUBLISHED_DAY, locale)
  return (
    <ValueReveal
      as="time"
      dateTime={day}
      className="local-time"
      hiddenText={` (${date})`}
      popupLabel={date}
      popup={date}
    >
      {publishedAgo(day, locale)}
    </ValueReveal>
  )
}

/** Three bars that rise and fall: the mark of the video on screen. */
function PlayingMark({ children }: { children?: ReactNode }) {
  return (
    <span className="wiki-video-theater-playing">
      <span className="wiki-video-theater-eq" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {children}
    </span>
  )
}

const SHORT_LIST = 3
const NO_PARTS: readonly VideoPart[] = []

/** Something the reader can reach: still in the page and drawn, not inside a hidden tab. */
function onScreen(element: Element | null | undefined): element is HTMLElement {
  return element instanceof HTMLElement && element.isConnected && element.getClientRects().length > 0
}

/**
 * Where focus goes when the theater closes. Opened from a gallery, it goes to the card of the video last watched, which
 * may be another card of the same gallery, or else back to the card that opened it; opened from anything else, back to
 * that. A target that cannot be seen (a card in a hidden tab, a button gone from the page) is skipped.
 */
function focusAfterClose(opener: Element | null, openerCard: string | null, watched: string | undefined) {
  const card = (id: string | null | undefined) =>
    id ? document.querySelector(`[data-video-card="${CSS.escape(id)}"]`) : null
  if (openerCard) {
    const target = [card(watched), card(openerCard), opener].find(onScreen)
    return target ?? null
  }
  return onScreen(opener) ? opener : null
}

/**
 * Watches a video at a useful size in one of the Wiki's steel frames, with the rest of its list beside it grouped by
 * kind, so moving between videos never reflows the page underneath. On a phone the same content becomes a drawer with
 * the player held at the top.
 */
export function VideoTheater({
  video,
  playlist,
  heading,
  patchName,
  name,
  label,
  parts,
  details,
  outdated,
  onSelect,
  onClose,
}: {
  video: PublicVideo | null
  playlist: readonly PublicVideo[]
  heading: string
  patchName?: (video: PublicVideo) => ReactNode
  /** The title over the video as the list draws it, such as with logos; its plain words when left out. */
  name?: (video: PublicVideo) => ReactNode
  /** What kind of video a row is; the purpose an editor gave it when left out. */
  label?: (video: PublicVideo) => string
  /** The parts of a video under its title, each a jump to where it starts. */
  parts?: (video: PublicVideo) => readonly VideoPart[]
  /** What else there is to know of a video, right under its title. */
  details?: (video: PublicVideo) => ReactNode
  /** Why a video shows its hero as it no longer is, or null; those are gathered under a heading of their own. */
  outdated?: (video: PublicVideo) => string | null
  onSelect: (video: PublicVideo) => void
  onClose: () => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [autoNext, setAutoNext] = useAutoNext()
  const activeRow = useRef<HTMLButtonElement>(null)
  const opener = useRef<Element | null>(null)
  const openerCard = useRef<string | null>(null)

  // The title stays readable while the dialog animates away, after the player itself has gone.
  const [shown, setShown] = useState(video)
  if (video && video !== shown) setShown(video)

  const shownParts = (shown && parts?.(shown)) || NO_PARTS
  // Where the reader jumped to, and the part on screen since; a new video starts over at its own start.
  const [place, setPlace] = useState({ id: "", jumps: 0, from: 0, part: -1 })
  if (shown && place.id !== shown.id)
    setPlace({ id: shown.id, jumps: 0, from: shown.startSeconds, part: partAt(shownParts, shown.startSeconds) })

  // The list is shown gathered by kind and played in that order, so the steps follow the rows on screen.
  const groups = useMemo(
    () =>
      kindGroups(playlist, (row) =>
        outdated?.(row) ? text(...OUTDATED_NAME) : (label?.(row) ?? purposeLabel(row.purpose, locale)),
      ),
    [playlist, label, outdated, locale, text],
  )
  const ordered = useMemo(() => groups.flatMap((group) => group.videos), [groups])
  const { index, previous, next } = neighbours(ordered, shown?.id)
  const playback = shown ? videoPlayback(shown, window.location.hostname) : null
  const portrait = playback?.kind === "frame" && playback.portrait
  const provider = shown ? providerName(shown) : ""
  const patch = shown ? patchName?.(shown) : undefined
  const many = playlist.length > 1

  useEffect(() => {
    if (!video) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
      if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']"))
        return
      const target = event.key === "ArrowRight" ? next : previous
      if (!target) return
      event.preventDefault()
      onSelect(target)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [video, next, previous, onSelect])

  useEffect(() => {
    activeRow.current?.scrollIntoView({ block: "nearest" })
  }, [shown?.id])

  const step = (target: PublicVideo | null, forward: boolean) => (
    <button
      type="button"
      className="wiki-video-theater-step"
      disabled={!target}
      aria-label={forward ? text("Video tiếp", "Next video") : text("Video trước", "Previous video")}
      onClick={() => target && onSelect(target)}
    >
      <WikiIcon name={forward ? "chevronRight" : "chevronLeft"} size={16} />
    </button>
  )
  const reason = shown ? outdated?.(shown) : null
  const more = shown ? details?.(shown) : null
  const shownKind = shown ? (label?.(shown) ?? purposeLabel(shown.purpose, locale)) : ""

  return (
    <Dialog open={!!video} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="wiki-video-theater"
        data-single={!many || undefined}
        data-short={(many && playlist.length <= SHORT_LIST) || undefined}
        data-parts={shownParts.length > 0 || undefined}
        data-details={!!more || undefined}
        showCloseButton={false}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement
          openerCard.current = opener.current?.closest("[data-video-card]")?.getAttribute("data-video-card") ?? null
        }}
        onCloseAutoFocus={(event) => {
          const target = focusAfterClose(opener.current, openerCard.current, shown?.id)
          if (!target) return
          event.preventDefault()
          target.focus({ preventScroll: true })
          // The page stays where the reader left it; it only moves to a card of another video that is out of sight.
          const box = target.getBoundingClientRect()
          if (target !== opener.current && (box.bottom <= 0 || box.top >= window.innerHeight))
            target.scrollIntoView({ block: "center" })
        }}
      >
        {shown && (
          <>
            <header className="wiki-video-theater-head">
              <span className="wiki-video-theater-heading">{heading}</span>
              {many && index >= 0 && (
                <span className="wiki-video-theater-steps">
                  {step(previous, false)}
                  <span
                    className="wiki-video-theater-count"
                    aria-label={text(
                      `Video ${index + 1} trên ${ordered.length}`,
                      `Video ${index + 1} of ${ordered.length}`,
                    )}
                  >
                    {index + 1}/{ordered.length}
                  </span>
                  {step(next, true)}
                </span>
              )}
              <DialogClose className="wiki-video-theater-close" aria-label={text("Đóng video", "Close video")}>
                <WikiIcon name="close" size={18} />
              </DialogClose>
            </header>

            <div className="wiki-video-theater-stage" data-portrait={portrait || undefined}>
              {video && (
                <VideoPlayer
                  // A jump starts the player again at the part, as a new source would add a step to the history.
                  key={`${video.id}:${place.jumps}`}
                  video={{ ...video, startSeconds: place.from }}
                  fill
                  onTime={(seconds) => {
                    const part = partAt(shownParts, seconds)
                    setPlace((now) => (now.part === part ? now : { ...now, part }))
                  }}
                  onEnded={() => {
                    if (autoNext && next) onSelect(next)
                  }}
                />
              )}
            </div>

            <div className="wiki-video-theater-now">
              {shownKind && <span className="wiki-video-theater-kind">{shownKind}</span>}
              <DialogTitle className="wiki-video-theater-title">{name?.(shown) ?? shown.title}</DialogTitle>
              {more}
              {shownParts.length > 0 && (
                <TheaterParts
                  parts={shownParts}
                  current={place.part}
                  onJump={(part) =>
                    setPlace((now) => ({ ...now, jumps: now.jumps + 1, from: shownParts[part]!.seconds, part }))
                  }
                />
              )}
              <DialogDescription asChild>
                <div className="wiki-video-theater-facts">
                  <MetaFacts
                    facts={[
                      shown.channelName && {
                        key: "channel",
                        label: text("Kênh", "Channel"),
                        icon: <WikiIcon name="user" size={14} />,
                        value: shown.channelName,
                      },
                      shown.publishedOn && {
                        key: "day",
                        label: text("Ngày đăng", "Published"),
                        icon: <WikiIcon name="season" size={14} />,
                        value: <Published day={shown.publishedOn} at={shown.publishedAt} locale={locale} />,
                      },
                      shown.durationSeconds && {
                        key: "length",
                        label: text("Thời lượng", "Length"),
                        icon: <WikiIcon name="clock" size={14} />,
                        value: formatDuration(shown.durationSeconds),
                      },
                      !!patch && {
                        key: "patch",
                        label: text("Từ bản", "From"),
                        icon: <WikiIcon name="patch" size={14} />,
                        value: patch,
                      },
                    ]}
                  />
                </div>
              </DialogDescription>
              {reason && (
                <p className="wiki-video-theater-old">
                  <OutdatedMark />
                  <span>{reason}</span>
                </p>
              )}
              {shown.note && <p className="wiki-video-theater-note">{shown.note}</p>}
              <a
                className="wiki-video-theater-open"
                href={videoWatchUrl({ ...shown, startSeconds: place.from })}
                target="_blank"
                rel="noreferrer"
              >
                <WikiIcon name="external" size={14} />
                {provider ? `${text("Mở trên", "Open on")} ${provider}` : text("Mở liên kết gốc", "Open original link")}
              </a>
            </div>

            {many && (
              <TheaterPlaylist
                groups={groups}
                shown={shown}
                autoNext={autoNext}
                onAutoNext={setAutoNext}
                activeRow={activeRow}
                onSelect={onSelect}
              />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The parts of the video on screen, each with its picture and where it starts; the one playing is lit. */
function TheaterParts({
  parts,
  current,
  onJump,
}: {
  parts: readonly VideoPart[]
  current: number
  onJump: (index: number) => void
}) {
  const text = useWikiText()
  return (
    <ol className="wiki-video-theater-parts" aria-label={text("Các phần của video", "Parts of the video")}>
      {parts.map((part, index) => (
        <li key={part.seconds}>
          <button type="button" aria-current={index === current || undefined} onClick={() => onJump(index)}>
            {part.face && <img src={part.face} alt="" loading="lazy" decoding="async" />}
            {part.name}
            <span>{formatDuration(part.seconds)}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

/** The rest of the list: numbered rows under a small heading for each kind, the video on screen lit. */
function TheaterPlaylist({
  groups,
  shown,
  autoNext,
  onAutoNext,
  activeRow,
  onSelect,
}: {
  groups: readonly { kind: string; videos: readonly PublicVideo[] }[]
  shown: PublicVideo
  autoNext: boolean
  onAutoNext: (on: boolean) => void
  activeRow: RefObject<HTMLButtonElement | null>
  onSelect: (video: PublicVideo) => void
}) {
  const text = useWikiText()
  const listLabel = text("Danh sách phát", "Playlist")
  let number = 0
  return (
    <section className="wiki-video-theater-list" aria-label={listLabel}>
      <div className="wiki-video-theater-list-head">
        <span>{listLabel}</span>
        <label className="wiki-video-theater-switch">
          <input
            type="checkbox"
            role="switch"
            checked={autoNext}
            onChange={(event) => onAutoNext(event.target.checked)}
          />
          <span className="wiki-video-theater-switch-track" aria-hidden="true" />
          {text("Tự phát tiếp", "Autoplay")}
        </label>
      </div>
      <div ref={scrollFade} className="wiki-video-theater-groups wiki-scroll-fade">
        {groups.map((group) => (
          <section key={group.kind} className="wiki-video-theater-group">
            {group.kind && <h3>{group.kind}</h3>}
            <ol>
              {group.videos.map((row) => {
                const active = row.id === shown.id
                const at = number++
                return (
                  <li key={row.id}>
                    <button
                      ref={active ? activeRow : undefined}
                      type="button"
                      className="wiki-video-theater-row"
                      aria-current={active || undefined}
                      aria-label={`${text("Phát", "Play")}: ${row.title}`}
                      onClick={() => onSelect(row)}
                    >
                      <span className="wiki-video-theater-number">
                        {active ? <PlayingMark /> : String(at + 1).padStart(2, "0")}
                      </span>
                      <VideoThumbnail video={row} compact playing={active} />
                      <span className="wiki-video-theater-row-text">
                        <span className="wiki-video-theater-row-title">{row.title}</span>
                        <span className="wiki-video-theater-row-meta">
                          {active
                            ? text("Đang phát", "Playing")
                            : row.durationSeconds
                              ? formatDuration(row.durationSeconds)
                              : null}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </div>
    </section>
  )
}
