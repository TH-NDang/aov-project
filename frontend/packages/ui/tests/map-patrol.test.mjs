import assert from "node:assert/strict"
import { test } from "node:test"
import { strideAt, wayOf } from "../src/lib/map-patrol.ts"

const PACE = { walk: 10, leap: 2, rise: 3, turn: 1 }
const step = (x, y, leap) => ({ x, y, ...(leap && { leap }) })
/** Out of a rift, then along the ground on both sides of a gate: 3 + 2 seconds, then 4 + 2 + 4 and a turn each way. */
const river = wayOf({ path: [step(5, 5), step(10, 20, true), step(50, 20), step(60, 80, true), step(100, 80)] })
const at = (seconds, again) => strideAt(river, seconds, PACE, again)
const near = (stride, x, y) =>
  assert.ok(Math.hypot(stride.x - x, stride.y - y) < 0.2, `${stride.x}, ${stride.y} is at ${x}, ${y}`)

test("a way falls into the stretches that are walked and the leaps between them", () => {
  assert.deepEqual(river.rift, { x: 5, y: 5 })
  assert.deepEqual(
    river.stretches.map((line) => [line[0], line.at(-1)]),
    [
      [step(10, 20), step(50, 20)],
      [step(60, 80), step(100, 80)],
    ],
  )
  assert.deepEqual(river.leaps, [
    { from: step(5, 5), to: step(10, 20) },
    { from: step(50, 20), to: step(60, 80) },
  ])
})

test("a way without leaps is one stretch and has no rift", () => {
  const plain = wayOf({ path: [step(0, 0), step(10, 0), step(20, 0)] })
  assert.equal(plain.rift, null)
  assert.equal(plain.stretches.length, 1)
  assert.deepEqual(plain.leaps, [])
  assert.equal(wayOf({ path: [step(0, 0), step(9, 9, true)] }), null, "nothing of it is walked")
})

test("the monster grows out of its rift and leaps from there to its way", () => {
  assert.equal(at(0).shown, 0)
  near(at(1.5), 5, 5)
  assert.deepEqual([at(1.5).shown, at(1.5).rises], [0.5, true])
  assert.deepEqual([at(4).shown, at(4).rises], [0, false])
  assert.deepEqual(at(4).leap, { from: step(5, 5), to: step(10, 20), share: 0.5 })
  near(at(5), 10, 20)
})

test("it goes through the gate, turns at the far end and comes back the same way", () => {
  near(at(7), 30, 20)
  assert.equal(at(10).leap.to.x, 60)
  near(at(13), 80, 80)
  near(at(15.5), 100, 80)
  near(at(18), 80, 80)
  assert.equal(at(21).leap.to.x, 50)
  near(at(24), 30, 20)
  near(at(29), 30, 20)
})

test("it looks where it walks", () => {
  const side = (seconds) => Math.round(((at(seconds).turn % 360) + 360) % 360)
  assert.equal(side(7), 270, "towards the right of the map")
  assert.equal(side(18), 90, "and back")
})

test("told over and over it comes out of its rift anew, another monster each time", () => {
  assert.equal(at(5 + 22 + 0.5, true).shown, 0.5)
  near(at(5 + 22 + 1 + 1.5, true), 5, 5)
  assert.deepEqual([at(4, true).turns, at(5 + 22 + 1 + 4, true).turns], [0, 1])
})

test("in a match it changes only inside the gate, where nobody sees it", () => {
  assert.deepEqual([at(9.9).turns, at(10.1).turns, at(27).turns, at(32.1).turns], [0, 1, 1, 2])
  assert.equal(at(10).shown, 0)
})
