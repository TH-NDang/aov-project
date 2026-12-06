import type { ObjectiveKind } from "@aov/community-contracts"
import { gameToVideo } from "@aov/ui/lib/game-video"
import { timed, type BarCell, type BarMark, type WatchFight, type WatchMoment, type WatchTeam } from "./watch-types.ts"

/**
 * What the staff of one game shows, as the recorder of the Admin does: each objective as its icon in the lane of the
 * team that took it, each fight as its number on the line between them, a kill as a dot in its lane, a note on the
 * line. What the viewer has yet to come to is a dot on the line, which says that something happens and not what.
 * `mark` is what the bar says of the same thing, which the words and the place a press plays from are read from.
 */
export type StaffMark = { x: number; mark: BarMark } & (
  | { kind: "OBJECTIVE"; team: WatchTeam; objective: ObjectiveKind; count: number }
  | { kind: "FIGHT"; fight: WatchFight }
  | { kind: "KILL"; team: WatchTeam }
  | { kind: "NOTE" }
  | { kind: "AHEAD" }
)

/** Pixels an icon or the number of a fight takes along the staff. */
export const ICON = 20
/** Pixels within which marks still ahead are one dot. */
const AHEAD_APART = 6

const OBJECTIVES: readonly string[] = ["TURRET", "ABYSSAL_DRAGON", "DARK_SLAYER", "BASE", "OTHER"]
const isObjective = (kind: string): kind is ObjectiveKind => OBJECTIVES.includes(kind)

/** Where a second of the video stands on the staff, and where in the story; null outside the play of its game. */
function placeIn({ parts }: BarCell, second: number | null) {
  if (second == null) return null
  const box = parts.find(({ part }) => part.kind === "PLAY" && second >= part.from && second <= part.to)
  if (!box) return null
  const { part, left, width } = box
  return { x: left + ((second - part.from) / part.seconds) * width, at: part.at + second - part.from }
}

/** Moves marks apart along the staff, in their order and inside `width`, so that none covers another. */
function apart(marks: StaffMark[], width: number) {
  marks.sort((a, b) => a.x - b.x)
  const room = Math.max(0, width - ICON)
  const step = Math.min(ICON + 2, room / Math.max(1, marks.length - 1))
  marks.forEach((mark, index) => {
    mark.x = Math.max(mark.x, ICON / 2, index ? marks[index - 1]!.x + step : 0)
  })
  for (let index = marks.length - 1; index >= 0; index--) {
    const limit = index === marks.length - 1 ? width - ICON / 2 : marks[index + 1]!.x - step
    marks[index]!.x = Math.min(marks[index]!.x, limit)
  }
}

/** Whether a moment is one of the kills a fight counts. */
const inFight = ({ at, kind }: WatchMoment, fights: WatchFight[]) =>
  kind === "KILL" && fights.some(({ from, to, lives }) => !!lives && at >= from && at <= to)

/**
 * The marks of the staff of a game; `reached` is the second of the story the viewer has seen up to, after which a mark
 * only says that something happens.
 */
export function staffMarks(cell: BarCell, reached: number): StaffMark[] {
  const { moments, fights } = cell.chapter
  const icons: Record<WatchTeam, StaffMark[]> = { A: [], B: [] }
  const chips: StaffMark[] = []
  const rest: StaffMark[] = []
  const ahead: StaffMark[] = []
  for (const moment of moments) {
    const place = placeIn(cell, moment.second)
    if (!place || moment.second == null || inFight(moment, fights)) continue
    const { x, at } = place
    const told = at <= reached
    const mark: BarMark = {
      x,
      team: told ? moment.team : null,
      kind: moment.kind,
      height: 0,
      at,
      second: moment.second,
      ahead: !told,
      moment,
    }
    const { team, kind } = moment
    if (!told) ahead.push({ kind: "AHEAD", x, mark })
    else if (isObjective(kind) && team)
      icons[team].push({ kind: "OBJECTIVE", x, mark, team, objective: kind, count: moment.count })
    else if (kind === "KILL" && team) rest.push({ kind: "KILL", x, mark, team })
    else rest.push({ kind: "NOTE", x, mark })
  }
  for (const fight of fights) {
    const begins = placeIn(cell, fight.second)
    const ends = placeIn(cell, fight.until) ?? begins
    if (!begins || !ends || fight.second == null) continue
    const told = ends.at <= reached
    const mark: BarMark = {
      x: begins.x,
      team: told ? fight.team : null,
      kind: "KILL",
      height: 0,
      at: ends.at,
      second: fight.until ?? fight.second,
      ahead: !told,
      fight,
    }
    if (told) chips.push({ kind: "FIGHT", x: begins.x, mark, fight })
    else ahead.push({ kind: "AHEAD", x: begins.x, mark })
  }
  for (const lane of [icons.A, icons.B, chips]) apart(lane, cell.width)
  ahead.sort((a, b) => a.x - b.x)
  const dots = ahead.filter((mark, index) => !index || mark.x - ahead[index - 1]!.x >= AHEAD_APART)
  return [...icons.A, ...icons.B, ...chips, ...rest, ...dots]
}

/** The seconds of the story at which the staff of a game changes as the viewer comes to them. */
export function staffTimes({ chapter, parts }: BarCell): number[] {
  const at = (second: number | null) => placeIn({ chapter, parts } as BarCell, second)?.at
  const times = [
    ...chapter.moments.map(({ second }) => at(second)),
    ...chapter.fights.map(({ until, second }) => at(until) ?? at(second)),
  ]
  return times.filter((time): time is number => time != null).sort((a, b) => a - b)
}

/** A minute of a game on its staff. */
export type StaffTick = { x: number; minute: number }

/** The minutes of a game along its staff: every two of a short game, every five of a long one, never the first. */
export function staffTicks(cell: BarCell): StaffTick[] {
  const { chapter } = cell
  if (!timed(chapter)) return []
  const step = chapter.length > 20 * 60 ? 5 : 2
  const ticks: StaffTick[] = []
  for (let minute = step; minute * 60 < chapter.length; minute += step) {
    const place = placeIn(cell, gameToVideo(chapter.zero, chapter.pauses, minute * 60))
    if (place) ticks.push({ x: place.x, minute })
  }
  return ticks
}

/** Where a point of the staff stands in the video: its part, the second there, and the mark nearest to it. */
export function staffRead(cell: BarCell, marks: StaffMark[], x: number, near: number) {
  const box = cell.parts.find(({ left, width }) => x >= left && x <= left + width)
  if (!box) return null
  const { part, left, width } = box
  let found: StaffMark | null = null
  for (const mark of marks) {
    const away = Math.abs(mark.x - x)
    if (away <= near && (!found || away < Math.abs(found.x - x))) found = mark
  }
  const second = part.from + (width ? (x - left) / width : 0) * part.seconds
  return { cell, part, second, mark: found?.mark ?? null, x: found ? found.x : x }
}
