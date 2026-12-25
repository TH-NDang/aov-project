import { useMemo, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react"
import { clock, stretchesOf, type MapContent, type TempoMoment } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { labelsOf, momentName, signsOf } from "./map-layer-model"
import { MapClock } from "./map-clock"
import { SignIcon } from "./map-marker"
import type { MatchClock } from "./use-match-clock"
import "./map-timeline.css"

/** How far a press on a mark may slip before it is a drag, in pixels. */
const SLIP = 5

/** Lets a drag over the stretches of the match move the time; a press without one still opens the mark. */
function useDragOnMarks(onDrag: (at: number) => void) {
  const press = useRef<{ x: number; drags: boolean } | null>(null)
  return {
    onPointerDown: ({ clientX }: PointerEvent) => {
      press.current = { x: clientX, drags: false }
    },
    onPointerMove: ({ currentTarget, clientX, buttons, pointerId }: PointerEvent) => {
      if (!press.current || !buttons) return
      if (!press.current.drags && Math.abs(clientX - press.current.x) < SLIP) return
      if (!press.current.drags) currentTarget.setPointerCapture(pointerId)
      press.current.drags = true
      const { left, width } = currentTarget.getBoundingClientRect()
      onDrag((clientX - left) / width)
    },
    onClickCapture: (event: { stopPropagation: () => void }) => {
      if (press.current?.drags) event.stopPropagation()
      press.current = null
    },
  }
}

/**
 * The match under the board: what runs it, and the match as one line. Read the time on it, drag along it, or press one
 * of its stretches, each as long as its minutes and wearing what comes with it, to light that on the board.
 */
export function MapTimeline({
  content,
  images,
  end,
  matchClock,
  seconds,
  open,
  now,
  onOpen,
  onSeek,
  children,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  end: number
  matchClock: MatchClock
  /** The time the board shows: that of an open mark, or of the clock. */
  seconds: number
  /** The mark whose places the board points at. */
  open: TempoMoment | null
  /** The mark that has come last by the time shown, or null before the match has run. */
  now: TempoMoment | null
  onOpen: (moment: TempoMoment | null) => void
  /** Hears a time the reader picks on the line. */
  onSeek: (seconds: number) => void
  /** What is said under the line. */
  children: ReactNode
}) {
  const text = useWikiText()
  const { tempo } = content
  const stretches = useMemo(() => stretchesOf(tempo, end), [tempo, end])
  const seek = (share: number) => onSeek(Math.round(Math.min(1, Math.max(0, share)) * end))
  const drag = useDragOnMarks(seek)
  return (
    <section className="wiki-map-timeline" aria-label={text("Diễn biến trận", "The match")}>
      <MapClock seconds={seconds} matchClock={matchClock} />
      <div>
        <div className="wiki-map-timeline-rail" style={{ "--at": Math.min(1, seconds / end) } as CSSProperties}>
          <input
            type="range"
            min={0}
            max={end}
            step={10}
            value={seconds}
            aria-label={text("Thời điểm trận", "Match time")}
            aria-valuetext={clock(seconds)}
            onChange={(event) => onSeek(Number(event.target.value))}
          />
          <i />
          <ol {...drag}>
            {stretches.map(({ moment, from, to }) => {
              const isOpen = open?.seconds === moment.seconds
              const labels = labelsOf(moment)
              return (
                <li key={moment.seconds} style={{ "--from": from, "--to": to } as CSSProperties}>
                  <WikiTip title={text(...momentName(moment.seconds))} line={labels || moment.notice}>
                    <button
                      type="button"
                      aria-pressed={isOpen}
                      aria-label={`${text(...momentName(moment.seconds))}, ${labels}`}
                      data-now={now?.seconds === moment.seconds || undefined}
                      onClick={() => onOpen(isOpen ? null : moment)}
                    >
                      <span>
                        {signsOf(content, moment).map((sign) => (
                          <SignIcon key={sign.key} sign={sign} images={images} size={20} />
                        ))}
                      </span>
                      {clock(moment.seconds)}
                    </button>
                  </WikiTip>
                </li>
              )
            })}
          </ol>
        </div>
        {children}
      </div>
    </section>
  )
}
