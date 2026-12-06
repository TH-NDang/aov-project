import assert from "node:assert/strict"
import { test } from "node:test"
import { staffBars } from "../src/lib/watch-bar.ts"
import { ICON, staffMarks, staffRead, staffTicks, staffTimes, type StaffMark } from "../src/lib/watch-staff.ts"
import { storyOf } from "../src/lib/watch-story.ts"
import type { WatchTeam } from "../src/lib/watch-types.ts"
import { SGP_BME, watchGames } from "./fixtures/watch.ts"

const story = storyOf(watchGames(SGP_BME, 7))
// The second game of the match, the one the video is in, across a staff of 1000 px.
const { shown, all } = staffBars(story, 1, 1000)
const cell = shown.cells[0]!
const times = staffTimes(cell)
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

test("what the viewer has seen stands in the lane of the team that took it", () => {
  const marks = staffMarks(cell, Infinity)
  assert.ok(marks.every(({ kind }) => kind === "OBJECTIVE"))
  assert.deepEqual([lane(marks, "A").length, lane(marks, "B").length], [4, 12])
})

test("the marks of a lane stand apart and inside the staff", () => {
  const marks = staffMarks(cell, Infinity)
  for (const team of ["A", "B"] as const) {
    const xs = lane(marks, team)
    xs.forEach((x, index) => {
      assert.ok(x >= ICON / 2 && x <= cell.width - ICON / 2, `${team} ${x}`)
      if (index) assert.ok(x - xs[index - 1]! >= ICON + 2 - 1e-9, `${team} ${xs[index - 1]} ${x}`)
    })
  }
})

test("what the viewer has yet to come to is a dot that says neither who nor what", () => {
  const marks = staffMarks(cell, -1)
  assert.ok(marks.every(({ kind, mark }) => kind === "AHEAD" && mark.team === null && mark.ahead))
  // Sixteen moments, two of them at once in both lanes, which are one dot.
  assert.equal(marks.length, 15)
  marks.forEach((mark, index) => index && assert.ok(mark.x - marks[index - 1]!.x >= 6))
})

test("a staff changes only as the viewer comes to the next of its marks", () => {
  assert.equal(times.length, 16)
  assert.deepEqual(
    [...times].sort((a, b) => a - b),
    times,
  )
  const seen = (reached: number) => staffMarks(cell, reached).filter(({ kind }) => kind !== "AHEAD").length
  assert.equal(seen(times[5]!), 6)
  assert.equal(seen(times[5]! - 1), 5)
})

test("a staff marks every two minutes of a game of twenty or less, inside its play", () => {
  const ticks = staffTicks(cell)
  const play = cell.parts.find(({ part }) => part.kind === "PLAY")!
  assert.deepEqual(
    ticks.map(({ minute }) => minute),
    [2, 4, 6, 8, 10, 12],
  )
  assert.ok(ticks.every(({ x }) => x > play.left && x < play.left + play.width))
})

test("a press near a mark plays from the mark, and elsewhere from its own place", () => {
  const marks = staffMarks(cell, Infinity)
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
