import { useMemo, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react"
import { clock, momentAt, railAt, railStops, railTime, type MapContent, type TempoMoment } from "@aov/ui/lib/battle-map"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { momentName, signsOf } from "./map-layer-model"
import { SignIcon } from "./map-marker"
import { CLOCK_SPEEDS, type ClockSpeed, type MatchClock } from "./use-match-clock"
import "./map-timeline.css"

/**
 * What each speed of the clock is for, named by its use with what one second of the reader's time covers, since a bare
 * "x10" says nothing to someone who has not met the clock before.
 */
const SPEED_NAMES: Record<ClockSpeed, { name: readonly [string, string]; hint: readonly [string, string] }> = {
  1: { name: ["Giờ thật", "Real time"], hint: ["Chạy cùng trận", "With your match"] },
  10: { name: ["Nhanh ×10", "Fast ×10"], hint: ["1 giây = 10 giây", "1 s = 10 s"] },
  60: { name: ["Tua ×60", "Skim ×60"], hint: ["1 giây = 1 phút", "1 s = 1 min"] },
}

/** How far a press on a mark may slip before it is a drag, in pixels. */
const SLIP = 5

/** Lets a drag that begins on a mark move the time as one on the line does; a press without one still opens the mark. */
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
 * The match as one line under the board, as in the game: run it, read the time, drag along it, or press one of its
 * marks, which wear what comes then, to light it on the board. What else is asked of the match stands at its end.
 */
export function MapTimeline({
  content,
  images,
  end,
  seconds,
  open,
  onOpen,
  onSeek,
  matchClock,
  children,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  end: number
  /** The time the board shows: that of an open mark, or of the clock. */
  seconds: number
  /** The mark whose places the board points at. */
  open: TempoMoment | null
  onOpen: (moment: TempoMoment | null) => void
  /** Hears a time the reader picks on the line. */
  onSeek: (seconds: number) => void
  matchClock: MatchClock
  children: ReactNode
}) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const { tempo } = content
  const { running, speed } = matchClock
  const next = CLOCK_SPEEDS[(CLOCK_SPEEDS.indexOf(speed) + 1) % CLOCK_SPEEDS.length]!
  const stops = useMemo(() => railStops(tempo, end), [tempo, end])
  const at = railAt(seconds, stops)
  const seek = (share: number) => onSeek(Math.round(railTime(share, stops)))
  const drag = useDragOnMarks(seek)
  // Before the clock has run, no mark has come yet.
  const now = seconds > 0 ? momentAt(tempo, seconds) : null
  return (
    <section className="wiki-map-timeline" aria-label={text("Diễn biến trận", "The match")}>
      <div className="wiki-map-timeline-clock">
        <button
          type="button"
          className="wiki-map-timeline-play"
          data-running={running || undefined}
          aria-label={running ? text("Dừng", "Pause") : text("Chạy đồng hồ", "Run the clock")}
          onClick={() => {
            if (!running) matchClock.seek(seconds)
            matchClock.toggle()
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            {running ? <path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z" /> : <path d="m8 5 11 7-11 7Z" />}
          </svg>
        </button>
        <WikiTip title={text("Đồng hồ trận", "Match clock")} line={text("Phút và giây", "Minutes and seconds")} press>
          <output aria-label={text("Đồng hồ trận", "Match clock")} aria-live="off">
            {clock(seconds)}
          </output>
        </WikiTip>
        <WikiTip title={text(...SPEED_NAMES[speed].name)} line={text(...SPEED_NAMES[speed].hint)}>
          <button
            type="button"
            className="wiki-map-timeline-speed"
            aria-label={`${text("Tốc độ chạy", "Clock speed")}: ${text(...SPEED_NAMES[speed].name)}`}
            onClick={() => matchClock.setSpeed(next)}
          >
            {compact ? text(...SPEED_NAMES[speed].name) : `×${speed}`}
          </button>
        </WikiTip>
      </div>
      <div className="wiki-map-timeline-rail" style={{ "--at": at } as CSSProperties}>
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={Math.round(at * 1000)}
          aria-label={text("Thời điểm trận", "Match time")}
          aria-valuetext={clock(seconds)}
          onChange={(event) => seek(Number(event.target.value) / 1000)}
        />
        <ol {...drag}>
          {tempo.map((moment) => {
            const isOpen = open?.seconds === moment.seconds
            const signs = signsOf(content, moment)
            const labels = moment.callouts.map(({ label }) => label).join(", ")
            return (
              <li key={moment.seconds} style={{ "--mark": railAt(moment.seconds, stops) } as CSSProperties}>
                <WikiTip title={text(...momentName(moment.seconds))} line={moment.notice || labels}>
                  <button
                    type="button"
                    aria-pressed={isOpen}
                    aria-label={`${text(...momentName(moment.seconds))}, ${labels}`}
                    data-now={now?.seconds === moment.seconds || undefined}
                    onClick={() => onOpen(isOpen ? null : moment)}
                  >
                    <span data-empty={!signs.length || undefined}>
                      {signs.map((sign) => (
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
      <div className="wiki-map-timeline-panels">{children}</div>
    </section>
  )
}
