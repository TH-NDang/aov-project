import assert from "node:assert/strict"
import { test } from "node:test"
import { fightsAt } from "../src/lib/map-fights.ts"
import { marchTo, soldiersOf } from "../src/lib/map-march.ts"
import { pressTower, waveLanes } from "../src/lib/map-waves.ts"
import { content, lanesLost } from "./fixtures/lanes-map.mjs"

const lanes = waveLanes(content)
const [, mid] = lanes
const field = { content, lanes: [mid], fallen: new Set(), clearers: new Map() }
const pushing = (side) => new Map([["mid", side]])
const outerDown = pressTower(lanes, new Set(), "outer.red-mid")
const near = (a, b, by) => Math.abs(a - b) <= by * mid.length

test("two even sides have one fight in a lane, half way down it at first and still about there later on", () => {
  for (const [seconds, off] of [
    [70, 0.02],
    [600, 0.1],
  ]) {
    const [{ ahead, meets, shot }] = fightsAt(field, seconds)
    assert.equal(ahead, null)
    assert.equal(meets.length, 1)
    assert.ok(near(meets[0].at, mid.length / 2, off))
    assert.equal(shot, false)
  }
})

test("a side that pushes early on fights in the middle, and then comes under the outer tower", () => {
  const [{ ahead, meets, comes, guard, under, shot }] = fightsAt({ ...field, clearers: pushing("BLUE") }, 70)
  assert.equal(ahead, "BLUE")
  assert.ok(near(meets[0].at, mid.length / 2, 0.03))
  assert.equal(guard.ref, "outer.red-mid")
  assert.ok(comes.at > guard.covers[0])
  assert.deepEqual([under, shot], [false, true])
})

test("the middle lane fights with the enhanced soldier that the towers fallen in the other lanes bring it", () => {
  const broken = lanesLost(lanes, "RED", 3)
  const alone = new Set(mid.towers.RED.map(({ ref }) => ref))
  const [, one] = fightsAt({ ...field, lanes, fallen: alone }, 600)
  const [, all] = fightsAt({ ...field, lanes, fallen: broken }, 600)
  assert.notEqual(one.meets[0].at, all.meets[0].at)
})

test("both sides are read alike", () => {
  const [blue] = fightsAt({ ...field, clearers: pushing("BLUE") }, 600)
  const [red] = fightsAt({ ...field, clearers: pushing("RED") }, 600)
  // Each soldier has a luck of its own, so the fights of the two sides are alike and not the same.
  assert.ok(near(blue.meets[0].at, mid.length - red.meets[0].at, 0.05))
  assert.ok(near(blue.comes.at, mid.length - red.comes.at, 0.01))
})

test("the deepest fight moves on once the outer tower is down", () => {
  const deepest = (fallen) => fightsAt({ ...field, fallen, clearers: pushing("BLUE") }, 600)[0].meets[0].at
  assert.ok(deepest(outerDown) > deepest(new Set()) + 0.2 * mid.length)
})

test("waves that fight inside the ring of the tower are under it, those before the ring are not", () => {
  const [side] = lanes
  const innerLeft = pressTower(lanes, new Set(), side.towers.RED[0].ref)
  const pushed = { ...field, lanes: [side], fallen: innerLeft, clearers: new Map([[side.lane.code, "BLUE"]]) }
  const [early] = fightsAt(pushed, 300)
  assert.ok(early.meets[0].at < early.guard.covers[0])
  assert.equal(early.under, false)
  const [late] = fightsAt(pushed, 960)
  assert.ok(late.meets[0].at > late.guard.covers[0])
  assert.equal(late.under, true)
})

test("the strongest soldiers push up to where the last tower stood, unless both sides have them", () => {
  const lost = lanesLost(lanes, "RED", 3)
  const [{ ahead, meets, guard }] = fightsAt({ ...field, lanes, fallen: lost }, 600)
  assert.equal(ahead, "BLUE")
  assert.equal(guard.ref, "base.red")
  assert.ok(meets[0].at > lanes[0].towers.RED[0].at)
  const both = new Set([...lost, ...lanesLost(lanes, "BLUE", 3)])
  assert.equal(fightsAt({ ...field, fallen: both }, 600)[0].ahead, null)
})

test("the fights a reader sees are at the places told, all but a short one", () => {
  for (const [fallen, side] of [
    [new Set(), "BLUE"],
    [outerDown, "BLUE"],
    [new Set(), "RED"],
  ]) {
    const played = { ...field, fallen, clearers: pushing(side) }
    const [{ meets }] = fightsAt(played, 600)
    let [march, all, told] = [undefined, 0, 0]
    for (let seconds = 600; seconds < 660; seconds++) {
      march = marchTo(played, seconds, march)
      const fighting = soldiersOf(played.lanes, march).filter((soldier) => soldier.fighting && !soldier.shotBy)
      const sides = new Set(fighting.map((soldier) => soldier.side))
      if (sides.size < 2) continue
      const first = Math.max(...fighting.filter(({ side: of }) => of === "BLUE").map(({ stride }) => stride))
      all++
      if (meets.some(({ at }) => near(at, first, 0.08))) told++
    }
    assert.ok(told > all * 0.8)
  }
})
