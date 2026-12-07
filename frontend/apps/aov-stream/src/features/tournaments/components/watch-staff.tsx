import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { ZOOM_STEP } from "../../../lib/staff-view"
import { staffBars, xOf } from "../../../lib/watch-bar"
import { toStory } from "../../../lib/watch-place"
import { markKeys, staffMarks, staffRead, staffTicks } from "../../../lib/watch-staff"
import type { BarRead, Chapter, WatchMatch } from "../../../lib/watch-types"
import { StaffZoom } from "./staff-zoom"
import { currentGame } from "./story-bar"
import { useStaffView } from "./use-staff-view"
import { StaffCard } from "./watch-staff-card"
import { StaffHeads } from "./watch-staff-heads"
import { markRead, playRead, StaffMarkView } from "./watch-staff-mark"
import "./watch-staff.css"

/** Pixels of the staff by its size: at both ends, the heads of the lanes, a lane, the line, the minutes, an icon. */
const SIZES = {
  wide: { side: 20, head: 76, lane: 26, line: 20, ruler: 14, icon: 16 },
  phone: { side: 12, head: 26, lane: 22, line: 18, ruler: 12, icon: 14 },
} as const
/** Pixels before the line of a wide staff, where its lanes are named; a strip over it begins its games there too. */
export const STAFF_HEAD = SIZES.wide.head
/** Pixels from a mark within which the pointer reads it. */
const NEAR = 10
/** Pixels past the ends of the staff that still count as its game; the place of the video beyond is another game. */
const EDGE = 24

/**
 * The game the video is in, along its own line as the recorder of the Admin shows it: what each team took in its lane,
 * each fight as the stretch of the play it took, under what was taken in it, the minutes under the line, and the place
 * of the video. A press plays from there: a mark from a little before it, a fight from its beginning. The marks take
 * the keys, one stop for them all, moved along by the arrows; the plus and minus keys zoom, 0 shows the whole game.
 */
export function WatchStaff({
  match,
  width,
  size,
}: {
  match: WatchMatch
  width: number
  size: "wide" | "phone"
}): ReactNode {
  const sizes = SIZES[size]
  const current = useWatch(currentGame)
  const chapter = match.story.chapters[current]
  if (!chapter) return null
  return (
    <div
      className="tn-watch-staff"
      data-size={size}
      style={
        {
          "--staff-side": `${sizes.side}px`,
          "--staff-head": `${sizes.head}px`,
          "--staff-lane": `${sizes.lane}px`,
          "--staff-line": `${sizes.line}px`,
          "--staff-ruler": `${sizes.ruler}px`,
        } as CSSProperties
      }
    >
      <StaffHeads match={match} chapter={chapter} names={size === "wide"} />
      <StaffView
        key={chapter.index}
        match={match}
        chapter={chapter}
        track={Math.max(0, width - sizes.side * 2 - sizes.head)}
        size={size}
      />
    </div>
  )
}

/** The line of one game in a window as wide as `track`, zoomed and panned (`useStaffView`), with the zoom by it. */
function StaffView({
  match,
  chapter,
  track,
  size,
}: {
  match: WatchMatch
  chapter: Chapter
  track: number
  size: "wide" | "phone"
}) {
  const { text } = useStreamLocale()
  const { story } = match
  const sizes = SIZES[size]
  const [read, setRead] = useState<BarRead | null>(null)
  const { view, zoom, first, most } = useStaffView(chapter, track, size, () => setRead(null))
  const long = track * zoom
  const { shown, all } = useMemo(() => staffBars(story, chapter.index, long), [story, chapter.index, long])
  const cell = shown.cells[0]!
  const marks = useMemo(() => staffMarks(cell), [cell])
  const ticks = useMemo(() => staffTicks(cell), [cell])
  // A mark keeps its key as the staff zooms, and the keys their stop on it, wherever the zoom moves it among the others.
  const named = useMemo(() => {
    const keys = markKeys(marks)
    return new Map(marks.map((mark, index) => [mark, keys[index]!]))
  }, [marks])
  const pressed = useMemo(() => [...marks].sort((a, b) => a.x - b.x), [marks])
  const [stop, setStop] = useState<string | null>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  // A game with no time has no place for the video on its staff.
  const timed = cell.parts.length > 0
  useLayoutEffect(() => {
    const write = (second: number) => {
      const element = view.plane()
      const { video } = watch.view()
      if (!element || !video) return
      const { x } = xOf(story, all, video, second)
      const inside = timed && x >= -EDGE && x <= long + EDGE
      const head = Math.min(long, Math.max(0, x))
      element.style.setProperty("--staff-x", `${head.toFixed(1)}px`)
      element.style.setProperty("--story-at", toStory(story, video, second).at.toFixed(1))
      element.toggleAttribute("data-head", inside)
      view.follow(inside ? head : null)
    }
    write(watch.view().second)
    return watch.onTime(write)
  }, [story, all, long, view, timed])

  const at = (event: MouseEvent<HTMLElement>) => event.clientX - event.currentTarget.getBoundingClientRect().left
  // Whether the pointer is on the line between the lanes, where the fights are read before the marks near them.
  const online = (event: MouseEvent<HTMLElement>) => {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top
    return y >= sizes.lane && y <= sizes.lane + sizes.line
  }
  const own = Math.max(
    0,
    pressed.findIndex((mark) => named.get(mark) === stop),
  )
  const move = (way: number, event: KeyboardEvent) => {
    event.preventDefault()
    const next = Math.min(pressed.length - 1, Math.max(0, way))
    setStop(named.get(pressed[next]!) ?? null)
    buttons.current[next]?.focus()
  }
  const keys = (event: KeyboardEvent) => {
    const zoomBy = (factor: number) => {
      event.preventDefault()
      view.zoomBy(factor, pressed[own]?.x)
    }
    if (event.key === "ArrowRight" || event.key === "ArrowDown") move(own + 1, event)
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") move(own - 1, event)
    if (event.key === "Home") move(0, event)
    if (event.key === "End") move(pressed.length - 1, event)
    if (event.key === "+" || event.key === "=") zoomBy(ZOOM_STEP)
    if (event.key === "-" || event.key === "_") zoomBy(1 / ZOOM_STEP)
    if (event.key === "0") {
      event.preventDefault()
      view.zoomTo(1)
    }
  }
  const timedPlay = cell.parts.some(({ part }) => part.kind === "PLAY")
  return (
    <>
      <div
        ref={view.viewRef}
        className="tn-watch-staff-view"
        data-zoomed={zoom > 1.001 || undefined}
        {...view.handlers}
      >
        <div
          ref={view.planeRef}
          className="tn-watch-staff-plane"
          style={{ width: long }}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse" && !view.dragging())
              setRead(staffRead(cell, marks, at(event), NEAR, online(event)))
          }}
          onPointerLeave={() => setRead(null)}
          onClick={(event) => {
            if (!(event.target as HTMLElement).closest("button"))
              playRead(staffRead(cell, marks, at(event), NEAR, online(event)))
          }}
        >
          {cell.parts.map(({ part, left, width: span }) => (
            <span
              key={part.from}
              className="tn-watch-staff-band"
              data-kind={part.kind}
              style={
                {
                  left,
                  width: span,
                  "--from": part.at,
                  "--long": part.seconds,
                  "--band-left": `${left}px`,
                  "--band-end": `${left + span}px`,
                } as CSSProperties
              }
              aria-hidden="true"
            >
              <i />
              {part.kind === "DRAFT" && (
                <small>
                  <span>{text("Cấm chọn", "Draft")}</span>
                </small>
              )}
            </span>
          ))}
          {!timedPlay && (
            <span className="tn-watch-staff-blank">
              {chapter.game.drafting
                ? text("Ván này đang cấm chọn", "This game is being drafted")
                : text("Ván này chưa có mốc thời gian", "This game is not timed yet")}
            </span>
          )}
          {ticks.map(({ x, minute }) => (
            <span
              key={minute}
              className="tn-watch-staff-tick"
              style={{ "--x": `${x}px` } as CSSProperties}
              aria-hidden="true"
            >
              {minute}′
            </span>
          ))}
          <span className="tn-watch-staff-head" aria-hidden="true" />
          <div
            className="tn-watch-staff-marks"
            role="group"
            aria-label={text(`Diễn biến ván ${chapter.number}`, `Game ${chapter.number} as it went`)}
            onKeyDown={keys}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setRead(null)
            }}
          >
            {marks.map((mark) => {
              const index = pressed.indexOf(mark)
              return (
                <StaffMarkView
                  key={named.get(mark)}
                  match={match}
                  cell={cell}
                  mark={mark}
                  icon={sizes.icon}
                  stop={index === own}
                  onFocus={(event) => {
                    setStop(named.get(mark) ?? null)
                    if (!event.currentTarget.matches(":focus-visible")) return
                    view.reveal(mark.x)
                    setRead(markRead(cell, mark))
                  }}
                  refer={(element) => {
                    buttons.current[index] = element
                  }}
                />
              )
            })}
          </div>
          {read && <span className="tn-watch-staff-hair" style={{ left: read.x }} aria-hidden="true" />}
        </div>
        {/* What the pointer reads stands over the window; the plane under it may be panned. */}
        {read && <StaffCard read={read} match={match} x={read.x - view.pan()} room={track} />}
        {zoom > 1.001 && (
          <span className="tn-watch-staff-rail" aria-hidden="true">
            <i />
          </span>
        )}
      </div>
      <StaffZoom size={size} zoom={zoom} first={first} most={most} onZoom={(to) => view.zoomTo(to)} />
    </>
  )
}
