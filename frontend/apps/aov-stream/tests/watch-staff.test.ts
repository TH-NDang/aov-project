import assert from "node:assert/strict"
import { test } from "node:test"
import type { Fight } from "@aov/community-contracts"
import { pressAt, staffBars } from "../src/lib/watch-bar.ts"
import {
  ICON,
  LEAST_FIGHT,
  markKeys,
  staffMarks,
  staffRead,
  staffTicks,
  type StaffMark,
} from "../src/lib/watch-staff.ts"
import { leadIn, storyOf } from "../src/lib/watch-story.ts"
import type { WatchTeam } from "../src/lib/watch-types.ts"
import { SGP_BME, watchGames } from "./fixtures/watch.ts"

const story = storyOf(watchGames(SGP_BME, 7))
// The second game of the match, the one the video is in, across a staff of 1000 px.
const { shown, all } = staffBars(story, 1, 1000)
const cell = shown.cells[0]!
const lane = (marks: StaffMark[], team: WatchTeam) =>
  marks.flatMap((mark) => (mark.kind === "OBJECTIVE" && mark.team === team ? [mark.x] : []))

test("a staff draws the game the video is in, with the others off its ends", () => {
  assert.equal(shown.cells.length, 1)
  assert.equal(cell.chapter.number, 2)
  assert.deepEqual(
    all.cells.map(({ left }) => Math.sign(left)),
    [-1, 0, 1, 1, 1, 1],
  )
  assert.deepEqual(
    cell.parts.map(({ part }) => part.kind),
    ["DRAFT", "PLAY"],
  )
})

test("everything recorded stands in the lane of the team that took it, also what the video has yet to show", () => {
  const marks = staffMarks(cell)
  assert.ok(marks.every(({ kind }) => kind === "OBJECTIVE"))
  assert.deepEqual([lane(marks, "A").length, lane(marks, "B").length], [4, 12])
})

test("the marks of a lane stand apart and inside the staff", () => {
  const marks = staffMarks(cell)
  for (const team of ["A", "B"] as const) {
    const xs = lane(marks, team)
    xs.forEach((x, index) => {
      assert.ok(x >= ICON / 2 && x <= cell.width - ICON / 2, `${team} ${x}`)
      if (index) assert.ok(x - xs[index - 1]! >= ICON + 2 - 1e-9, `${team} ${xs[index - 1]} ${x}`)
    })
  }
})

test("a staff marks its minutes as close as their numbers stand apart, inside its play", () => {
  const minutes = (width: number) => staffTicks(staffBars(story, 1, width).shown.cells[0]!).map(({ minute }) => minute)
  assert.deepEqual(minutes(1000), [2, 4, 6, 8, 10, 12])
  assert.deepEqual(minutes(3000), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])
  assert.deepEqual(minutes(400), [5, 10])
  const play = cell.parts.find(({ part }) => part.kind === "PLAY")!
  assert.ok(staffTicks(cell).every(({ x }) => x > play.left && x < play.left + play.width))
})

test("each mark keeps its key as the staff zooms, and no two share one", () => {
  const keys = (width: number) => markKeys(staffMarks(staffBars(story, 1, width).shown.cells[0]!))
  const close = keys(4000)
  assert.deepEqual(keys(1000), close)
  assert.equal(new Set(close).size, close.length)
})

test("a press near a mark plays from the mark, and elsewhere from its own place", () => {
  const marks = staffMarks(cell)
  const first = marks.find(({ kind }) => kind === "OBJECTIVE")!
  const near = staffRead(cell, marks, first.x + 3, 10)!
  assert.equal(near.mark, first.mark)
  assert.equal(near.x, first.x)
  const draft = staffRead(cell, marks, 5, 10)!
  assert.equal(draft.mark, null)
  assert.equal(draft.part?.kind, "DRAFT")
  assert.equal(Math.round(draft.second), 3155)
  // Between the draft and the play there is nothing to press.
  assert.equal(staffRead(cell, marks, 302.5, 10), null)
})

test("a fight is the stretch of the play it took, drawn under what was taken in it and read from its beginning", () => {
  const [game] = watchGames([SGP_BME[0]!], 7)
  const fight = (id: string, from: number, to: number, known: Partial<Fight> = {}): Fight => ({
    id,
    fromSeconds: from,
    toSeconds: to,
    highlight: false,
    ...known,
  })
  game!.content.timeline = {
    pauses: [],
    events: [
      { id: "e1", kind: "OBJECTIVE", objective: "TURRET", atSeconds: 400, side: "RED" },
      { id: "e2", kind: "OBJECTIVE", objective: "ABYSSAL_DRAGON", atSeconds: 330, side: "RED" },
    ],
    fights: [fight("long", 300, 360, { favoured: "RED", redKills: 3, blueKills: 1 }), fight("short", 100, 101)],
  }
  const fought = storyOf([game!])
  const one = staffBars(fought, 0, 1000).shown.cells[0]!
  const marks = staffMarks(one)
  const zones = marks.flatMap((mark) => (mark.kind === "FIGHT" ? [mark] : []))
  assert.deepEqual(
    marks.map(({ kind }) => kind),
    ["FIGHT", "FIGHT", "OBJECTIVE", "OBJECTIVE"],
  )
  const [short, long] = zones
  // A long fight keeps its place, from its first blow to its last; a short one is never too narrow to be seen.
  const play = one.parts.find(({ part }) => part.kind === "PLAY")!
  const at = (second: number) => play.left + ((second - play.part.from) / play.part.seconds) * play.width
  assert.ok(Math.abs(long!.x - at(long!.fight.second!)) < 1e-6)
  assert.ok(Math.abs(long!.end - at(long!.fight.until!)) < 1e-6)
  assert.ok(Math.abs(short!.end - short!.x - LEAST_FIGHT) < 1e-6)
  // Inside it, a fight is what the staff reads but for the icons over it in the lanes, and it plays from its beginning.
  const dragon = marks.find((mark) => mark.kind === "OBJECTIVE" && mark.objective === "ABYSSAL_DRAGON")!
  assert.ok(dragon.x > long!.x && dragon.x < long!.end)
  assert.equal(staffRead(one, marks, dragon.x + 2, 10)!.mark, dragon.mark)
  const read = staffRead(one, marks, dragon.x + 2, 10, true)!
  assert.equal(read.mark, long!.mark)
  assert.equal(read.x, long!.x)
  assert.equal(pressAt(read)!.second, leadIn(long!.fight.second!))
  assert.equal(staffRead(one, marks, (long!.x + long!.end) / 2 + 20, 10)!.mark, long!.mark)
})

test("a pause a team called stands in its lane where the game stopped, and plays from just before it", () => {
  const called = (side?: "BLUE" | "RED") =>
    storyOf(watchGames([{ ...SGP_BME[0]!, pauses: [[300, 90, ...(side ? [side] : [])] as [number, number]] }], 7))
  const one = (side?: "BLUE" | "RED") => staffBars(called(side), 0, 1000).shown.cells[0]!
  assert.equal(
    staffMarks(one()).filter(({ kind }) => kind === "PAUSE").length,
    0,
    "a pause nobody named is only the cut in the play",
  )
  const cell = one("RED")
  const marks = staffMarks(cell)
  const pause = marks.find((mark) => mark.kind === "PAUSE")!
  assert.ok(pause.kind === "PAUSE")
  const red = cell.chapter.sides.A === "RED" ? "A" : "B"
  assert.equal(pause.team, red)
  assert.deepEqual(pause.pause, { at: 300, seconds: 90, team: red })
  assert.equal(pause.mark.second, cell.chapter.zero! + 300)
  assert.equal(pressAt(staffRead(cell, marks, pause.x, 10))!.second, cell.chapter.zero! + 300 - 6)
  const keys = markKeys(marks)
  assert.equal(new Set(keys).size, keys.length)
})
