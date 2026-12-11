import type { CSSProperties, FocusEvent, ReactNode } from "react"
import { ObjectiveMark, useGrown } from "../../../components/objective-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { watch } from "../../../components/watch-session"
import { pressAt } from "../../../lib/watch-bar"
import { teamsDown } from "../../../lib/watch-place"
import type { StaffMark } from "../../../lib/watch-staff"
import type { BarCell, BarRead, Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { readWords } from "../../../lib/watch-words"
import "./watch-staff-mark.css"

/** What a press on a mark plays, and what it says. */
export function markRead(cell: BarCell, { mark, x }: StaffMark): BarRead {
  const part = cell.parts.find(({ part }) => mark.second >= part.from && mark.second <= part.to)?.part ?? null
  return { cell, part, second: mark.second, mark, x }
}

/** Plays what a point of the staff stands for: a mark from a little before it, a fight from its beginning. */
export function playRead(read: BarRead | null) {
  const target = pressAt(read)
  if (target) watch.go(target)
}

/** The side of the map a team played a game on, which colours its lane. */
const sideOf = (chapter: Chapter, team: WatchTeam | null) => (team && chapter.sides[team]) || undefined

/** The lane of a team: the one on the blue side has the lane over the line. */
const laneOf = (chapter: Chapter, team: WatchTeam | null) =>
  team ? (teamsDown(chapter)[0] === team ? "up" : "down") : undefined

/**
 * One mark of the staff: a button that plays the video from a little before it, or a fight from its beginning, and
 * says from when and what happened. `stop` makes it the one of the marks the keys come to.
 */
export function StaffMarkView({
  match,
  cell,
  mark,
  icon,
  stop,
  onFocus,
  refer,
}: {
  match: WatchMatch
  cell: BarCell
  mark: StaffMark
  icon: number
  stop: boolean
  onFocus(event: FocusEvent<HTMLButtonElement>): void
  refer(element: HTMLButtonElement | null): void
}): ReactNode {
  const { text } = useStreamLocale()
  const grown = useGrown()
  const { chapter } = cell
  const read = markRead(cell, mark)
  const { time, what } = readWords(read, match, text, grown)
  const label = [text(`Xem từ ${time}`, `Watch from ${time}`), what].filter(Boolean).join(": ")
  const style = { "--x": `${mark.x}px`, "--long": mark.kind === "FIGHT" ? `${mark.end - mark.x}px` : undefined }
  // A trade of skills went to neither side, whoever lost more lives in it.
  const team =
    mark.kind === "OBJECTIVE" || mark.kind === "PAUSE"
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
      onFocus={onFocus}
      onClick={() => playRead(read)}
    >
      {mark.kind === "OBJECTIVE" && (
        <>
          <ObjectiveMark
            objective={mark.objective}
            size={icon}
            side={sideOf(chapter, team)}
            at={mark.mark.moment?.at}
          />
          {mark.count > 1 && <small>{mark.count}</small>}
        </>
      )}
      {mark.kind === "PAUSE" && <StreamIcon name="pause" size={icon - 4} />}
    </button>
  )
}
