import assert from "node:assert/strict"
import { test } from "node:test"
import {
  CLOSEST,
  followedPan,
  panInside,
  READABLE,
  revealedPan,
  staffZooms,
  storyAt,
  storyX,
  zoomedPan,
} from "../src/lib/staff-view.ts"
import { STAFF_CUT, staffOf } from "../src/lib/watch-bar.ts"
import { storyOf } from "../src/lib/watch-story.ts"
import { SGP_BME, UNTIMED_MIDDLE, watchGames } from "./fixtures/watch.ts"

// The second game of SGP–BME: a draft of 356 seconds of the video, then 822 of play.
const game = storyOf(watchGames(SGP_BME, 7)).chapters[1]!

test("a game opens closer on a phone, with a second as wide as the marks of a lane need to stand apart", () => {
  assert.equal(staffZooms(game, 1400, READABLE.wide).first, 1)
  const phone = staffZooms(game, 340, READABLE.phone)
  assert.ok(phone.first > 1)
  const play = staffOf(game, 340 * phone.first).parts.find(({ part }) => part.kind === "PLAY")!
  assert.ok(Math.abs(play.width / play.part.seconds - READABLE.phone) < 1e-9)
  assert.ok(Math.abs(phone.most * 340 - (game.seconds * CLOSEST + STAFF_CUT)) < 1e-9)
})

test("a game that nearly fits shows whole at first", () => {
  // At the pixels a second a wide staff wants, the game takes 710: 600 would zoom 1.18 times, 500 1.42 times.
  assert.equal(staffZooms(game, 600, READABLE.wide).first, 1)
  assert.ok(Math.abs(staffZooms(game, 500, READABLE.wide).first - 1.4196) < 1e-4)
})

test("a game whose play is not timed does not zoom", () => {
  const untimed = storyOf(watchGames(UNTIMED_MIDDLE, 5)).chapters[1]!
  assert.deepEqual(staffZooms(untimed, 340, READABLE.phone), { first: 1, most: 1 })
})

test("a second of the game and its point on the staff read each other back; past a part is its end", () => {
  const cell = staffOf(game, 1000)
  for (const at of [1231, 1400, 1587, 2000, 2409]) assert.ok(Math.abs(storyAt(cell, storyX(cell, at)) - at) < 1e-9)
  const [draft, play] = cell.parts
  assert.equal(storyAt(cell, draft!.left + draft!.width + 1), 1587)
  assert.equal(storyAt(cell, play!.left + play!.width + 50), 2409)
})

test("a zoom keeps the second of the game under its anchor where it was", () => {
  const from = { zoom: 2, pan: 300 }
  const before = storyAt(staffOf(game, 680), 300 + 120)
  const pan = zoomedPan(game, 340, from, 5, 120)
  assert.ok(Math.abs(storyAt(staffOf(game, 1700), pan + 120) - before) < 1e-9)
  // Zoomed out about the right of the view, the whole game ends there.
  assert.equal(zoomedPan(game, 340, { zoom: 3, pan: 680 }, 1, 340), 0)
})

test("a pan stays on the plane", () => {
  assert.equal(panInside(-20, 1000, 340), 0)
  assert.equal(panInside(900, 1000, 340), 660)
  assert.equal(panInside(50, 340, 340), 0)
})

test("the staff follows the video only as it nears an edge, and then shows it a third in", () => {
  // 340 pixels of a plane of 1000, from 200 on: the place of the video stays put between 240 and 500.
  assert.equal(followedPan(300, 200, 340, 1000), 200)
  assert.equal(followedPan(520, 200, 340, 1000), 520 - 340 / 3)
  assert.equal(followedPan(150, 200, 340, 1000), 150 - 340 / 3)
  assert.equal(followedPan(990, 200, 340, 1000), 660)
})

test("a mark out of sight comes into it a little in from the edge it was past", () => {
  assert.equal(revealedPan(300, 200, 340, 1000), 200)
  assert.equal(revealedPan(150, 200, 340, 1000), 126)
  assert.equal(revealedPan(600, 200, 340, 1000), 284)
})
