import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import { VideoPlayer, VideoThumbnail } from "./video-player"
import {
  formatDuration,
  kindRuns,
  neighbours,
  providerName,
  purposeLabel,
  videoPlayback,
  videoWatchUrl,
  type PublicVideo,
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
  label,
  onSelect,
  onClose,
}: {
  video: PublicVideo | null
  playlist: readonly PublicVideo[]
  heading: string
  patchName?: (video: PublicVideo) => ReactNode
  /** What kind of video a row is; the purpose an editor gave it when left out. */
  label?: (video: PublicVideo) => string
  onSelect: (video: PublicVideo) => void
  onClose: () => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [autoNext, setAutoNext] = useAutoNext()
  const activeRow = useRef<HTMLButtonElement>(null)
  const opener = useRef<Element | null>(null)

  // The title stays readable while the dialog animates away, after the player itself has gone.
  const [shown, setShown] = useState(video)
  if (video && video !== shown) setShown(video)

  const { index, previous, next } = neighbours(playlist, shown?.id)
  const playback = shown ? videoPlayback(shown, window.location.hostname) : null
  const portrait = playback?.kind === "frame" && playback.portrait
  const provider = shown ? providerName(shown) : ""
  const patch = shown ? patchName?.(shown) : undefined
  const kind = (row: PublicVideo) => label?.(row) ?? purposeLabel(row.purpose, locale)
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
  const shownKind = shown ? kind(shown) : ""

  return (
    <Dialog open={!!video} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="wiki-video-theater"
        data-single={!many || undefined}
        showCloseButton={false}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement
        }}
        onCloseAutoFocus={(event) => {
          // A shortcut elsewhere on the page gets focus back by default, which does not scroll: the reader stays put.
          if (!opener.current?.closest("[data-video-card]")) return
          // A card returns to the video last watched, which may be another card in the same gallery.
          const card = shown && document.querySelector<HTMLElement>(`[data-video-card="${CSS.escape(shown.id)}"]`)
          if (!card) return
          event.preventDefault()
          card.focus({ preventScroll: true })
          card.scrollIntoView({ block: "nearest" })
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
                      `Video ${index + 1} trên ${playlist.length}`,
                      `Video ${index + 1} of ${playlist.length}`,
                    )}
                  >
                    {index + 1}/{playlist.length}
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
                  key={video.id}
                  video={video}
                  fill
                  onEnded={() => {
                    if (autoNext && next) onSelect(next)
                  }}
                />
              )}
            </div>

            <div className="wiki-video-theater-now">
              {shownKind && <span className="wiki-video-theater-kind">{shownKind}</span>}
              <DialogTitle className="wiki-video-theater-title">{shown.title}</DialogTitle>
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
                        value: <LocalTime value={shown.publishedOn} format={PUBLISHED_DAY} locale={locale} />,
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
              {shown.note && <p className="wiki-video-theater-note">{shown.note}</p>}
              <a className="wiki-video-theater-open" href={videoWatchUrl(shown)} target="_blank" rel="noreferrer">
                <WikiIcon name="external" size={14} />
                {provider ? `${text("Mở trên", "Open on")} ${provider}` : text("Mở liên kết gốc", "Open original link")}
              </a>
            </div>

            {many && (
              <TheaterPlaylist
                playlist={playlist}
                shown={shown}
                kind={kind}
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

/** The rest of the list: numbered rows under a small heading for each run of one kind, the video on screen lit. */
function TheaterPlaylist({
  playlist,
  shown,
  kind,
  autoNext,
  onAutoNext,
  activeRow,
  onSelect,
}: {
  playlist: readonly PublicVideo[]
  shown: PublicVideo
  kind: (video: PublicVideo) => string
  autoNext: boolean
  onAutoNext: (on: boolean) => void
  activeRow: RefObject<HTMLButtonElement | null>
  onSelect: (video: PublicVideo) => void
}) {
  const text = useWikiText()
  const listLabel = text("Danh sách phát", "Playlist")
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
      <div className="wiki-video-theater-groups">
        {kindRuns(playlist, kind).map((run) => (
          <section key={run.videos[0]!.video.id} className="wiki-video-theater-group">
            {run.kind && <h3>{run.kind}</h3>}
            <ol>
              {run.videos.map(({ video: row, at }) => {
                const active = row.id === shown.id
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
