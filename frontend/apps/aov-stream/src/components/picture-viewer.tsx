import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./picture-viewer.css"

/** How far a picture is pulled down before letting go closes the viewer, in pixels. */
const PULL_TO_CLOSE = 110

/**
 * Pictures over the whole screen, such as those of a post. A bar on top says which picture of how many and what they
 * belong to, with the close button; a row of small pictures at the foot jumps to any of them. Pictures go by the arrow keys,
 * the side buttons or a swipe. On a phone a tap on the picture hides the bars for a clean view, and pulling it down
 * closes the viewer; Escape, the close button and a press beside the picture close it everywhere.
 */
export function PictureViewer({
  urls,
  alt,
  captions,
  at,
  onClose,
}: {
  urls: string[]
  /** What they all belong to. */
  alt: string
  /** What each says of itself, in the order of `urls`; one without keeps `alt`. */
  captions?: readonly (string | null)[]
  /** The picture it opens at. */
  at: number
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const dialog = useRef<HTMLDialogElement>(null)
  const track = useRef<HTMLOListElement>(null)
  const strip = useRef<HTMLOListElement>(null)
  const [index, setIndex] = useState(at)
  const [bare, setBare] = useState(false)
  const [pull, setPull] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  useLayoutEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
    if (track.current) track.current.scrollLeft = at * track.current.clientWidth
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = "hidden"
    return () => {
      document.documentElement.style.overflow = overflow
    }
  }, [at])
  useEffect(() => {
    track.current?.focus({ preventScroll: true })
  }, [])
  // Two fingers enlarge the page, picture and all; a finger then moves it about instead of pulling the picture down.
  useEffect(() => {
    const view = window.visualViewport
    const read = () => setZoomed((view?.scale ?? 1) > 1.01)
    view?.addEventListener("resize", read)
    return () => view?.removeEventListener("resize", read)
  }, [])
  // The small picture of the one shown stays in view in the row.
  useEffect(() => {
    strip.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" })
  }, [index])
  const close = () => dialog.current?.close()
  const go = (to: number) => {
    const row = track.current
    if (row && to >= 0 && to < urls.length) row.scrollTo({ left: to * row.clientWidth, behavior: "smooth" })
  }
  // A finger pulling the picture down: the track only scrolls sideways, so the pull reaches here.
  const pullStart = (event: PointerEvent) => {
    if (event.pointerType === "touch" && !zoomed)
      start.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
  }
  const pullMove = (event: PointerEvent) => {
    const from = start.current
    if (!from || from.id !== event.pointerId) return
    const down = event.clientY - from.y
    if (Math.abs(down) > Math.abs(event.clientX - from.x)) setPull(Math.max(0, down))
  }
  const pullEnd = () => {
    if (pull > PULL_TO_CLOSE) close()
    start.current = null
    setPull(0)
  }
  const many = urls.length > 1
  return (
    <dialog
      ref={dialog}
      className="pv"
      data-bare={bare || undefined}
      data-pulling={pull > 0 || undefined}
      data-zoomed={zoomed || undefined}
      style={{ "--pv-pull": `${pull}px`, "--pv-fade": Math.min(pull / 320, 0.6) } as CSSProperties}
      aria-label={text(`Ảnh của ${alt}`, `Images of ${alt}`)}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
        event.preventDefault()
        go(index + (event.key === "ArrowRight" ? 1 : -1))
      }}
    >
      <header className="pv-bar">
        {many && (
          <span className="pv-count" aria-live="polite">
            {index + 1} / {urls.length}
          </span>
        )}
        <span className="pv-title">{captions?.[index] || alt}</span>
        <button type="button" className="pv-button pv-close" aria-label={text("Đóng", "Close")} onClick={close}>
          <StreamIcon name="close" size={22} />
        </button>
      </header>
      <ol
        ref={track}
        className="pv-track"
        tabIndex={-1}
        onScroll={({ currentTarget: row }) => setIndex(Math.round(row.scrollLeft / row.clientWidth))}
        onPointerDown={pullStart}
        onPointerMove={pullMove}
        onPointerUp={pullEnd}
        onPointerCancel={() => {
          start.current = null
          setPull(0)
        }}
      >
        {urls.map((url, position) => (
          <li key={`${url}-${position}`} onClick={(event) => event.target === event.currentTarget && close()}>
            <img
              src={url}
              alt={text(`${alt} · ảnh ${position + 1}`, `${alt} · image ${position + 1}`)}
              onClick={() => compact && setBare(!bare)}
            />
          </li>
        ))}
      </ol>
      {many && (
        <>
          <button
            type="button"
            className="pv-button pv-side pv-back"
            aria-label={text("Ảnh trước", "Previous image")}
            disabled={index === 0}
            onClick={() => go(index - 1)}
          >
            <StreamIcon name="chevronLeft" size={26} />
          </button>
          <button
            type="button"
            className="pv-button pv-side pv-next"
            aria-label={text("Ảnh sau", "Next image")}
            disabled={index === urls.length - 1}
            onClick={() => go(index + 1)}
          >
            <StreamIcon name="chevronRight" size={26} />
          </button>
          <ol ref={strip} className="pv-strip" aria-label={text("Chọn ảnh", "Choose an image")}>
            {urls.map((url, position) => (
              <li key={`${url}-${position}`}>
                <button
                  type="button"
                  aria-label={text(`Ảnh ${position + 1}`, `Image ${position + 1}`)}
                  aria-current={position === index || undefined}
                  onClick={() => go(position)}
                >
                  <img src={url} alt="" loading="lazy" />
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </dialog>
  )
}
