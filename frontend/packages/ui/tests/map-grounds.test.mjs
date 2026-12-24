import assert from "node:assert/strict"
import { test } from "node:test"
import { inside, isWalked } from "../src/lib/battle-map.ts"
import { areaGround, groundsOf, laneGrounds, laneOutline } from "../src/lib/map-grounds.ts"

const square = (x0, y0, x1, y1) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]
const lane = {
  code: "low",
  name: "Low",
  glyph: "DRAGON",
  positions: [],
  heroCodes: [],
  path: [
    { x: 10, y: 95 },
    { x: 90, y: 95 },
  ],
}
const content = {
  lanes: [lane, { ...lane, code: "jungle", path: [] }],
  objects: [{ code: "base", glyph: "BASE", positions: [{ x: 8, y: 92 }] }],
  areas: [{ code: "home", name: "Home", outline: square(0, 80, 20, 100) }],
  terrain: [
    { kind: "JUNGLE", outline: square(25, 40, 85, 92) },
    { kind: "WALL", outline: square(50, 91, 56, 94) },
  ],
}
const outline = laneOutline(content, lane)
const at = (x, y) => inside({ x, y }, outline)

test("a lane is as wide as the jungle and the edge of the map leave it", () => {
  assert.ok(at(35, 95) && at(35, 92.6) && at(35, 98.8))
  assert.ok(!at(35, 91.5) && !at(35, 99.6))
})

test("a rock beside a lane narrows it", () => {
  assert.ok(at(53, 95))
  assert.ok(!at(53, 93))
})

test("a lane ends where a base begins", () => {
  assert.ok(!at(15, 95))
  assert.ok(at(24, 95))
})

test("only lanes that soldiers walk are ground", () => {
  assert.deepEqual(
    laneGrounds(content).map(({ ref }) => ref),
    ["low"],
  )
})

test("the name of an area stands inside it, in the middle first", () => {
  const ground = areaGround({ code: "home", name: "Home", side: "BLUE", outline: square(0, 80, 20, 100) })
  assert.deepEqual(ground.spots[0], { x: 10, y: 90 })
  assert.ok(ground.spots.length > 1 && ground.spots.every((spot) => inside(spot, ground.outline)))
})

test("a jungler and a support walk a way of their own, not a lane of soldiers", () => {
  assert.equal(isWalked(lane), true)
  for (const glyph of ["JUNGLE", "SUPPORT"]) assert.equal(isWalked({ ...lane, glyph }), false)
  assert.equal(isWalked({ ...lane, path: [] }), false)
})

test("the grounds of a map are its areas and then its lanes, each with borders of its own", () => {
  const grounds = groundsOf(content)
  assert.deepEqual(
    grounds.map(({ ref }) => ref),
    ["home", "low"],
  )
  assert.ok(grounds.every(({ rings }) => rings.length > 0))
})
