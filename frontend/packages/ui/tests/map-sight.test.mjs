import assert from "node:assert/strict"
import { test } from "node:test"
import {
  blindBushes,
  CELLS,
  coverAt,
  freeGround,
  isSeen,
  isShownTo,
  lightFor,
  lightOf,
  looksOf,
  mirrored,
  posts,
  REACH,
  seenFrom,
  seersOf,
} from "../src/lib/map-sight.ts"

const spot = (key, side, x, y) => ({ key, side, label: null, x, y })
const bush = [
  { x: 40, y: 40 },
  { x: 44, y: 40 },
  { x: 44, y: 44 },
  { x: 40, y: 44 },
]
const content = {
  objects: [
    { code: "base", glyph: "BASE", positions: [spot("blue", "BLUE", 8, 92), spot("red", "RED", 92, 8)] },
    { code: "tower", glyph: "TOWER", positions: [spot("one", "BLUE", 50, 90), spot("two", "RED", 90, 50)] },
    { code: "wolf", glyph: "PAW", positions: [spot(null, null, 30, 30)] },
  ],
  terrain: [{ kind: "BUSH", outline: bush }],
}
const watch = (extra = {}) => ({ content, fallen: new Set(), statues: [], ...extra })
const soldier = (side, x, y, shown = 1) => ({
  id: "a",
  code: "s",
  lane: "mid",
  side,
  x,
  y,
  turn: 0,
  shown,
  stride: 0,
  fighting: false,
})

const cellOf = (x, y) => Math.floor(((y + 10) / 120) * CELLS) * CELLS + Math.floor(((x + 10) / 120) * CELLS)

test("the buildings of a side see, but not those of the other or a fallen tower", () => {
  assert.deepEqual(posts(watch(), "BLUE"), [
    { x: 8, y: 92, reach: REACH.base, who: "base" },
    { x: 50, y: 90, reach: REACH.tower, who: "tower" },
  ])
  assert.deepEqual(posts(watch({ fallen: new Set(["tower.one"]) }), "BLUE"), [
    { x: 8, y: 92, reach: REACH.base, who: "base" },
  ])
})

test("eyes and soldiers see for their own side only, and a soldier that has gone sees nothing", () => {
  const statues = [
    { hero: null, side: "BLUE", x: 20, y: 20 },
    { hero: "b", side: "RED", x: 60, y: 60 },
  ]
  const soldiers = [soldier("BLUE", 30, 70), soldier("RED", 70, 30), soldier("BLUE", 31, 70, 0.2)]
  assert.deepEqual(seersOf(watch({ statues }), "BLUE", soldiers).slice(2), [
    { x: 20, y: 20, reach: REACH.hero, who: statues[0] },
    { x: 30, y: 70, reach: REACH.soldier, who: "s" },
  ])
})

test("a place is seen up to the reach of a seer", () => {
  const seers = [{ x: 50, y: 50, reach: 10 }]
  assert.equal(isSeen(seers, [], { x: 59.5, y: 50 }), true)
  assert.equal(isSeen(seers, [], { x: 60.5, y: 50 }), false)
})

test("who stands in a bush is seen only once the side has somebody in it", () => {
  const beside = { hero: "a", side: "BLUE", x: 47, y: 42 }
  const within = { hero: "a", side: "BLUE", x: 41, y: 41 }
  const sees = (statues) => {
    const asked = watch({ statues })
    return isSeen(seersOf(asked, "BLUE", []), blindBushes(asked, "BLUE", []), { x: 43, y: 43 })
  }
  assert.equal(sees([beside]), false)
  assert.equal(sees([within]), true)
  assert.equal(sees([beside, { ...within, side: "RED" }]), false)
})

test("the light is full at a seer, soft at its edge and none beyond, and dimmer in a bush nobody stands in", () => {
  const light = lightOf([{ x: 50, y: 42, reach: 12 }], [bush])
  assert.equal(light[cellOf(50, 42)], 255)
  assert.ok(light[cellOf(62, 42)] > 60 && light[cellOf(62, 42)] < 200)
  assert.equal(light[cellOf(70, 42)], 0)
  assert.ok(light[cellOf(42, 42)] > 0 && light[cellOf(42, 42)] < 128)
})

test("what either side sees is light, and a soldier on its way lights the dark it walks through", () => {
  const at = (soldiers) => {
    const light = lightFor(looksOf(watch(), soldiers), "BOTH")
    return [cellOf(8, 92), cellOf(92, 8), cellOf(60, 60)].map((cell) => light[cell])
  }
  assert.deepEqual(at([]), [255, 255, 0])
  assert.deepEqual(at([soldier("RED", 60, 60)]), [255, 255, 255])
})

test("the light of one side leaves what only the other one sees dark", () => {
  const at = (viewer) => {
    const light = lightFor(looksOf(watch(), [soldier("RED", 60, 60)]), viewer)
    return [cellOf(8, 92), cellOf(92, 8), cellOf(60, 60)].map((cell) => light[cell])
  }
  assert.deepEqual(at("BLUE"), [255, 0, 0])
  assert.deepEqual(at("RED"), [0, 255, 255])
})

test("a side sees its own everywhere and the enemy only in its light", () => {
  const looks = looksOf(watch(), [soldier("BLUE", 60, 60)])
  const [near, far] = [
    { x: 62, y: 60 },
    { x: 80, y: 30 },
  ]
  const seen = (viewer) => [near, far].map((at) => isShownTo(looks, viewer, "RED", at))
  assert.deepEqual(seen("BLUE"), [true, false])
  assert.deepEqual(seen("RED"), [true, true])
  assert.deepEqual(seen("BOTH"), [true, true])
})

test("a bush is as light as for the side that sees into it", () => {
  const light = (statues) => lightFor(looksOf(watch({ statues }), []), "BOTH")[cellOf(42, 42)]
  const beside = { hero: null, side: "BLUE", x: 47, y: 42 }
  assert.ok(light([beside]) < 128)
  assert.equal(light([beside, { hero: null, side: "RED", x: 41, y: 41 }]), 255)
})

test("a hero is found out by the towers, soldiers and heroes of the enemy, never by its own side", () => {
  const cover = (statues, soldiers, side, at) => {
    const asked = watch({ statues })
    return coverAt(asked, looksOf(asked, soldiers), side, at)
  }
  const open = { x: 60, y: 60 }
  assert.equal(cover([], [], "BLUE", { x: 90, y: 55 }), "seen")
  assert.equal(cover([], [], "BLUE", open), null)
  assert.equal(cover([], [soldier("RED", 62, 60)], "BLUE", open), "seen")
  assert.equal(cover([], [soldier("BLUE", 62, 60)], "BLUE", open), null)
  assert.equal(cover([{ hero: "a", side: "RED", x: 55, y: 60 }], [], "BLUE", open), "seen")
})

test("a hero in a bush is hidden until an enemy steps into the same bush", () => {
  const cover = (enemy) => {
    const asked = watch({ statues: [{ hero: null, side: "RED", ...enemy }] })
    return coverAt(asked, looksOf(asked, []), "BLUE", { x: 43, y: 43 })
  }
  assert.equal(cover({ x: 47, y: 42 }), "hidden")
  assert.equal(cover({ x: 41, y: 41 }), "seen")
})

test("a place has its like across the river", () => {
  assert.deepEqual(mirrored({ x: 8, y: 92, hero: "a" }), { x: 92, y: 8, hero: "a" })
})

test("who would stand in a wall stands beside it, and anybody else where asked", () => {
  const outline = [
    { x: 40, y: 10 },
    { x: 44, y: 10 },
    { x: 44, y: 60 },
    { x: 40, y: 60 },
  ]
  const free = freeGround({ terrain: [{ kind: "WALL", outline }] })
  assert.deepEqual(free({ x: 39, y: 30 }), { x: 39, y: 30 })
  const beside = free({ x: 41, y: 30 })
  assert.ok(beside.x < 40 && beside.x > 38.5 && Math.abs(beside.y - 30) < 1, JSON.stringify(beside))
})

test("a lit place is seen from the nearest of those who see it", () => {
  const looks = looksOf(watch(), [soldier("RED", 40, 80)])
  const from = (viewer, x, y) => {
    const seen = seenFrom(looks, viewer, { x, y })
    return seen && `${seen.side} ${seen.seer.who}`
  }
  assert.equal(from("BOTH", 25, 75), "BLUE base")
  assert.equal(from("BOTH", 48, 88), "BLUE tower")
  assert.equal(from("BOTH", 38, 80), "RED s")
  assert.equal(from("BLUE", 38, 80), "BLUE base")
})

test("nobody is named for a place in the dark or in a bush with nobody in it", () => {
  const looks = looksOf(watch(), [soldier("BLUE", 46, 46)])
  assert.equal(seenFrom(looks, "BOTH", { x: 20, y: 20 }), null)
  assert.equal(seenFrom(looks, "BLUE", { x: 42, y: 42 }), null)
})
