import type { ObjectiveKind } from "@aov/community-contracts"
import { gameToVideo } from "@aov/ui/lib/game-video"
import { calledPauses } from "./watch-place.ts"
import { timed, type BarCell, type BarMark, type WatchFight, type WatchPause, type WatchTeam } from "./watch-types.ts"

/**
 * What the staff of one game shows, as the recorder of the Admin does: each objective as its icon in the lane of the
 * team that took it, a pause where it began in the lane of the team that called it, a note on the line, and each fight
 * as the stretch of the play it took, from `x` to `end`, under what was taken in it. Everything recorded shows at once,
 * also what the video has yet to come to. `mark` is what the bar says of the same thing, which the words and the place
 * a press plays from are read from.
 */
export type StaffMark = { x: number; mark: BarMark } & (
  | { kind: "OBJECTIVE"; team: WatchTeam; objective: ObjectiveKind; count: number }
  | { kind: "PAUSE"; team: WatchTeam; pause: WatchPause }
  | { kind: "FIGHT"; fight: WatchFight; end: number }
  | { kind: "NOTE" }
)

/** Pixels an icon takes along the staff. */
export const ICON = 20
/** Pixels a fight takes along the staff at least, however short it was. */
export const LEAST_FIGHT = 6

const OBJECTIVES: readonly string[] = ["TURRET", "ABYSSAL_DRAGON", "DARK_SLAYER", "BOSS", "BASE", "OTHER"]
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

/**
 * The marks of the staff of a game, each where it happened: the fights first, as the stretches of play the others stand
 * over. A fight keeps its place; the icons of a lane move apart where they would cover each other.
 */
export function staffMarks(cell: BarCell): StaffMark[] {
  const { moments, fights } = cell.chapter
  const icons: Record<WatchTeam, StaffMark[]> = { A: [], B: [] }
  const zones: StaffMark[] = []
  const rest: StaffMark[] = []
  for (const moment of moments) {
    const place = placeIn(cell, moment.second)
    if (!place || moment.second == null) continue
    const { x, at } = place
    const { team, kind } = moment
    const mark: BarMark = { x, team, kind, height: 0, at, second: moment.second, moment }
    if (isObjective(kind) && team)
      icons[team].push({ kind: "OBJECTIVE", x, mark, team, objective: kind, count: moment.count })
    else rest.push({ kind: "NOTE", x, mark })
  }
  // A pause a team called stands in its lane where the game stopped; one nobody named is only the cut in the play.
  if (timed(cell.chapter))
    for (const pause of calledPauses(cell.chapter)) {
      const second = gameToVideo(cell.chapter.zero, cell.chapter.pauses, pause.at)
      const place = placeIn(cell, second)
      if (!place) continue
      const { x, at } = place
      const mark: BarMark = { x, team: pause.team, kind: "PAUSE", height: 0, at, second, pause }
      icons[pause.team].push({ kind: "PAUSE", x, mark, team: pause.team, pause })
    }
  for (const fight of fights) {
    const begins = placeIn(cell, fight.second)
    const ends = placeIn(cell, fight.until) ?? begins
    if (!begins || !ends || fight.second == null) continue
    const second = fight.until ?? fight.second
    const mark: BarMark = { x: begins.x, team: fight.team, kind: "KILL", height: 0, at: ends.at, second, fight }
    // A fight too short to be seen grows around its middle, inside the staff.
    const long = Math.min(cell.width, Math.max(LEAST_FIGHT, ends.x - begins.x))
    const x = Math.min(cell.width - long, Math.max(0, Math.min(begins.x, (begins.x + ends.x - long) / 2)))
    zones.push({ kind: "FIGHT", x, end: x + long, mark, fight })
  }
  for (const lane of [icons.A, icons.B]) apart(lane, cell.width)
  return [...zones, ...icons.A, ...icons.B, ...rest]
}

/** A key for each mark that it keeps as the staff zooms: what it is, when, whose, and how many such came before it. */
export function markKeys(marks: StaffMark[]): string[] {
  const seen = new Map<string, number>()
  return marks.map((mark) => {
    const what =
      mark.kind === "FIGHT" ? `FIGHT:${mark.fight.number}` : `${mark.mark.kind}:${mark.mark.second}:${mark.mark.team}`
    const count = seen.get(what) ?? 0
    seen.set(what, count + 1)
    return `${what}:${count}`
  })
}

/** A minute of a game on its staff. */
export type StaffTick = { x: number; minute: number }

/** Minutes between two marked minutes, the fewest whose numbers stand `TICK_ROOM` pixels apart. */
const TICK_STEPS = [1, 2, 5, 10]
/** Pixels between two marked minutes at least. */
const TICK_ROOM = 64

/**
 * The minutes of a game along its staff, never the first: every one where the staff is wide enough for their numbers,
 * else every two, five or ten.
 */
export function staffTicks(cell: BarCell): StaffTick[] {
  const { chapter } = cell
  const play = cell.parts.find(({ part }) => part.kind === "PLAY")
  if (!timed(chapter) || !play?.part.seconds) return []
  const perMinute = (play.width / play.part.seconds) * 60
  const step = TICK_STEPS.find((minutes) => minutes * perMinute >= TICK_ROOM) ?? TICK_STEPS.at(-1)!
  const ticks: StaffTick[] = []
  for (let minute = step; minute * 60 < chapter.length; minute += step) {
    const place = placeIn(cell, gameToVideo(chapter.zero, chapter.pauses, minute * 60))
    if (place) ticks.push({ x: place.x, minute })
  }
  return ticks
}

/**
 * Where a point of the staff stands in the video: its part, the second there, and what is marked there, a fight being
 * read from its beginning. On the line between the lanes that is the fight the point is in, else the mark nearest to
 * it; in a lane the other way round.
 */
export function staffRead(cell: BarCell, marks: StaffMark[], x: number, near: number, line = false) {
  const box = cell.parts.find(({ left, width }) => x >= left && x <= left + width)
  if (!box) return null
  const { part, left, width } = box
  const fight = marks.find((mark) => mark.kind === "FIGHT" && x >= mark.x && x <= mark.end) ?? null
  let found: StaffMark | null = line ? fight : null
  for (const mark of found ? [] : marks) {
    const away = Math.abs(mark.x - x)
    if (mark.kind !== "FIGHT" && away <= near && (!found || away < Math.abs(found.x - x))) found = mark
  }
  found ??= fight
  const second = part.from + (width ? (x - left) / width : 0) * part.seconds
  return { cell, part, second, mark: found?.mark ?? null, x: found ? found.x : x }
}
