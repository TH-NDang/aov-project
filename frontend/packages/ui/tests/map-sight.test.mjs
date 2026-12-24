import assert from "node:assert/strict"
import { test } from "node:test"
import { blindBushes, CELLS, isSeen, lightOf, mirrored, posts, REACH, seersOf, shareLit } from "../src/lib/map-sight.ts"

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
const watch = (extra = {}) => ({ content, side: "BLUE", fallen: new Set(), statues: [], ...extra })
const soldier = (side, x, y, shown = 1) => ({
  id: "a",
  code: "s",
  side,
  x,
  y,
  turn: 0,
  shown,
  stride: 0,
  fighting: false,
})

test("the buildings of a side see, but not those of the other or a fallen tower", () => {
  assert.deepEqual(posts(watch()), [
    { x: 8, y: 92, reach: REACH.base },
    { x: 50, y: 90, reach: REACH.tower },
  ])
  assert.deepEqual(posts(watch({ fallen: new Set(["tower.one"]) })), [{ x: 8, y: 92, reach: REACH.base }])
})

test("heroes and soldiers see for their own side only, and a soldier that has gone sees nothing", () => {
  const statues = [
    { hero: "a", side: "BLUE", x: 20, y: 20 },
    { hero: "b", side: "RED", x: 60, y: 60 },
  ]
  const soldiers = [soldier("BLUE", 30, 70), soldier("RED", 70, 30), soldier("BLUE", 31, 70, 0.2)]
  assert.deepEqual(seersOf(watch({ statues }), soldiers).slice(2), [
    { x: 20, y: 20, reach: REACH.hero },
    { x: 30, y: 70, reach: REACH.soldier },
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
    return isSeen(seersOf(asked, []), blindBushes(asked, []), { x: 43, y: 43 })
  }
  assert.equal(sees([beside]), false)
  assert.equal(sees([within]), true)
  assert.equal(sees([beside, { ...within, side: "RED" }]), false)
})

test("the light is full at a seer, soft at its edge and none beyond, and dimmer in a bush nobody stands in", () => {
  const cell = (x, y) => Math.floor(((y + 10) / 120) * CELLS) * CELLS + Math.floor(((x + 10) / 120) * CELLS)
  const light = lightOf([{ x: 50, y: 42, reach: 12 }], [bush])
  assert.equal(light[cell(50, 42)], 255)
  assert.ok(light[cell(62, 42)] > 60 && light[cell(62, 42)] < 200)
  assert.equal(light[cell(70, 42)], 0)
  assert.ok(light[cell(42, 42)] > 0 && light[cell(42, 42)] < 128)
})

test("the lit share of the map counts only the map itself", () => {
  assert.equal(shareLit(lightOf([], [])), 0)
  assert.equal(shareLit(lightOf([{ x: 50, y: 50, reach: 200 }], [])), 100)
  const corner = shareLit(lightOf([{ x: 0, y: 100, reach: 20 }], []))
  assert.ok(Math.abs(corner - Math.PI) < 0.1, String(corner))
})

test("a place has its like across the river", () => {
  assert.deepEqual(mirrored({ x: 8, y: 92, hero: "a" }), { x: 92, y: 8, hero: "a" })
})
