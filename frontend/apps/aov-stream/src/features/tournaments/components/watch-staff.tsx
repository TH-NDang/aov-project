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
import { ObjectiveMark } from "../../../components/objective-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { pressAt, staffBars, xOf } from "../../../lib/watch-bar"
import { teamsDown, toStory } from "../../../lib/watch-place"
import { staffMarks, staffRead, staffTicks, type StaffMark } from "../../../lib/watch-staff"
import type { BarCell, BarRead, Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { readWords, shortName, type Say } from "../../../lib/watch-words"
import { currentGame } from "./story-bar"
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

/** What a press on a mark plays, and what it says. */
function readOf(cell: BarCell, { mark, x }: StaffMark): BarRead {
  const part = cell.parts.find(({ part }) => mark.second >= part.from && mark.second <= part.to)?.part ?? null
  return { cell, part, second: mark.second, mark, x }
}

function play(read: BarRead | null) {
  const target = pressAt(read)
  if (target) watch.go(target)
}

/** The side of the map a team played a game on, which colours its lane. */
const sideOf = (chapter: Chapter, team: WatchTeam | null) => (team && chapter.sides[team]) || undefined

/** The lane of a team: the one on the blue side has the lane over the line. */
const laneOf = (chapter: Chapter, team: WatchTeam | null) =>
  team ? (teamsDown(chapter)[0] === team ? "up" : "down") : undefined

/** One mark: a button that plays the video from a little before it, or a fight from its beginning. */
function StaffMarkView({
  cell,
  mark,
  icon,
  stop,
  label,
  onFocus,
  refer,
}: {
  cell: BarCell
  mark: StaffMark
  icon: number
  stop: boolean
  label: string
  onFocus(): void
  refer(element: HTMLButtonElement | null): void
}) {
  const { chapter } = cell
  const style = { "--x": `${mark.x}px`, "--long": mark.kind === "FIGHT" ? `${mark.end - mark.x}px` : undefined }
  // A trade of skills went to neither side, whoever lost more lives in it.
  const team =
    mark.kind === "OBJECTIVE" || mark.kind === "KILL"
      ? mark.team
      : mark.kind === "FIGHT" && mark.fight.trade
        ? null
        : mark.mark.team
  return (
    <button
      ref={refer}
      type="button"
      className="tn-watch-staff-mark"
      data-kind={mark.kind}
      data-lane={laneOf(chapter, team)}
      data-side={sideOf(chapter, team)}
      data-highlight={(mark.kind === "FIGHT" && mark.fight.highlight) || undefined}
      style={style as CSSProperties}
      tabIndex={stop ? 0 : -1}
      aria-label={label}
      title={label}
      onFocus={onFocus}
      onClick={() => play(readOf(cell, mark))}
    >
      {mark.kind === "OBJECTIVE" && (
        <>
          <ObjectiveMark objective={mark.objective} size={icon} side={sideOf(chapter, team)} />
          {mark.count > 1 && <small>{mark.count}</small>}
        </>
      )}
    </button>
  )
}

/** What a mark says, as a press on it: from when it plays, and what happened. */
function markLabel(read: BarRead, match: WatchMatch, text: Say) {
  const { time, what } = readWords(read, match, text)
  return [text(`Xem từ ${time}`, `Watch from ${time}`), what].filter(Boolean).join(": ")
}

/** The heads of the two lanes: whose lane is above the line, the blue side's, and whose below it. */
function StaffHeads({ match, chapter, names }: { match: WatchMatch; chapter: Chapter; names: boolean }) {
  return (
    <span className="tn-watch-staff-heads" aria-hidden="true">
      {teamsDown(chapter).map((team) => {
        const { logoUrl, logoDarkUrl } = match.teams[team]
        const name = shortName(match, team)
        return (
          <span key={team} data-side={sideOf(chapter, team)}>
            <StreamImage src={logoUrl} darkSrc={logoDarkUrl} logo name={name} />
            {names && <b>{name}</b>}
          </span>
        )
      })}
    </span>
  )
}

/**
 * The game the video is in, along its own line as the recorder of the Admin shows it: what each team took in its lane,
 * each fight as the stretch of the play it took, under what was taken in it, the minutes under the line, and the place
 * of the video. A press plays from there: a mark from a little before it, a fight from its beginning. The marks take
 * the keys, one stop for them all, moved along by the arrows.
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
  const { text } = useStreamLocale()
  const { story } = match
  const sizes = SIZES[size]
  const track = Math.max(0, width - sizes.side * 2 - sizes.head)
  const current = useWatch(currentGame)
  const chapter = story.chapters[current]
  const { shown, all } = useMemo(() => staffBars(story, current, track), [story, current, track])
  const cell = shown.cells[0]
  const marks = useMemo(() => (cell ? staffMarks(cell) : []), [cell])
  const ticks = useMemo(() => (cell ? staffTicks(cell) : []), [cell])
  const pressed = useMemo(() => [...marks].sort((a, b) => a.x - b.x), [marks])
  const [stop, setStop] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [read, setRead] = useState<BarRead | null>(null)
  const plane = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const write = (second: number) => {
      const element = plane.current
      const { video } = watch.view()
      if (!element || !video) return
      const { x } = xOf(story, all, video, second)
      const inside = x >= -EDGE && x <= track + EDGE
      element.style.setProperty("--staff-x", `${Math.min(track, Math.max(0, x)).toFixed(1)}px`)
      element.style.setProperty("--story-at", toStory(story, video, second).at.toFixed(1))
      element.toggleAttribute("data-head", inside)
    }
    write(watch.view().second)
    return watch.onTime(write)
  }, [story, all, track])

  if (!chapter || !cell) return null
  const at = (event: MouseEvent<HTMLElement>) => event.clientX - event.currentTarget.getBoundingClientRect().left
  // Whether the pointer is on the line between the lanes, where the fights are read before the marks near them.
  const online = (event: MouseEvent<HTMLElement>) => {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top
    return y >= sizes.lane && y <= sizes.lane + sizes.line
  }
  const move = (way: number, event: KeyboardEvent) => {
    event.preventDefault()
    const next = Math.min(pressed.length - 1, Math.max(0, way))
    setStop(next)
    buttons.current[next]?.focus()
  }
  const keys = (event: KeyboardEvent) => {
    const own = Math.min(stop, pressed.length - 1)
    if (event.key === "ArrowRight" || event.key === "ArrowDown") move(own + 1, event)
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") move(own - 1, event)
    if (event.key === "Home") move(0, event)
    if (event.key === "End") move(pressed.length - 1, event)
  }
  const words = read && readWords(read, match, text)
  const timedPlay = cell.parts.some(({ part }) => part.kind === "PLAY")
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
      <div
        ref={plane}
        className="tn-watch-staff-plane"
        onPointerMove={(event) => {
          if (event.pointerType === "mouse") setRead(staffRead(cell, marks, at(event), NEAR, online(event)))
        }}
        onPointerLeave={() => setRead(null)}
        onClick={(event) => {
          if (!(event.target as HTMLElement).closest("button"))
            play(staffRead(cell, marks, at(event), NEAR, online(event)))
        }}
      >
        {cell.parts.map(({ part, left, width: long }) => (
          <span
            key={part.from}
            className="tn-watch-staff-band"
            data-kind={part.kind}
            style={{ left, width: long, "--from": part.at, "--long": part.seconds } as CSSProperties}
            aria-hidden="true"
          >
            <i />
            {part.kind === "DRAFT" && long >= 64 && <small>{text("Cấm chọn", "Draft")}</small>}
          </span>
        ))}
        {!timedPlay && (
          <span className="tn-watch-staff-blank">
            {text("Ván này chưa có mốc thời gian", "This game is not timed yet")}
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
        >
          {marks.map((mark) => {
            const index = pressed.indexOf(mark)
            return (
              <StaffMarkView
                key={`${mark.kind}:${mark.mark.second}:${mark.mark.team}:${mark.x.toFixed(0)}`}
                cell={cell}
                mark={mark}
                icon={sizes.icon}
                stop={index === Math.min(stop, pressed.length - 1)}
                label={markLabel(readOf(cell, mark), match, text)}
                onFocus={() => setStop(index)}
                refer={(element) => {
                  buttons.current[index] = element
                }}
              />
            )
          })}
        </div>
        {read && words && (
          <>
            <span className="tn-watch-staff-hair" style={{ left: read.x }} aria-hidden="true" />
            <p
              className="tn-watch-staff-readout"
              data-end={read.x > track / 2 || undefined}
              style={{ "--x": `${read.x}px` } as CSSProperties}
              aria-hidden="true"
            >
              {words.time && <b>{words.time}</b>}
              {words.what && <span>{words.what}</span>}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
