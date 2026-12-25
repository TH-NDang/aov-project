import assert from "node:assert/strict"
import { test } from "node:test"
import { settle, TERRITORY_CELLS } from "../src/lib/map-territory.ts"

const square = (x0, y0, x1, y1) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]
const land = (outline, more = {}) => ({ kind: "land", side: "BLUE", outline, ...more })

const deep = ({ depth }, x, y) => {
  const cell = (value) => Math.floor((value / 100) * TERRITORY_CELLS)
  return depth[cell(y) * TERRITORY_CELLS + cell(x)]
}
const crosses = ({ rings }, x) => rings.flat().some((point) => Math.abs(point.x - x) < 0.3)

test("two grounds with a slit between them share one border in its middle", () => {
  const [left, right] = settle([land(square(20, 20, 48, 80)), land(square(52, 20, 80, 80))])
  for (const ground of [left, right]) assert.ok(crosses(ground, 50))
  assert.ok(deep(left, 40, 50) > 0 && deep(right, 40, 50) === 0)
  assert.ok(deep(right, 60, 50) > 0 && deep(left, 60, 50) === 0)
})

test("a lane keeps the spot where it crosses the river, and a pit the one it takes from a jungle", () => {
  const river = { kind: "river", side: null, outline: square(40, 0, 60, 100) }
  const lane = { kind: "lane", side: null, outline: square(0, 40, 100, 60) }
  const [first, second] = settle([river, lane])
  assert.equal(deep(first, 50, 50), 0)
  assert.ok(deep(second, 50, 50) > 0)
  const [jungle, pit] = settle([land(square(10, 10, 90, 90)), land(square(40, 40, 60, 60), { side: null })])
  assert.equal(deep(jungle, 50, 50), 0)
  assert.ok(deep(pit, 50, 50) > 0)
})

test("a ground cut in two by another one has a ring for each part", () => {
  const river = { kind: "river", side: null, outline: square(40, 5, 60, 95) }
  const lane = { kind: "lane", side: null, outline: square(5, 40, 95, 60) }
  assert.equal(settle([river, lane])[0].rings.length, 2)
})

test("a border has no corners: it turns a little at a time", () => {
  const [{ rings }] = settle([land(square(30, 30, 70, 70))])
  const [ring] = rings
  const turns = ring.map((point, index) => {
    const [next, after] = [ring[(index + 2) % ring.length], ring[(index + 4) % ring.length]]
    const turn = Math.atan2(after.y - next.y, after.x - next.x) - Math.atan2(next.y - point.y, next.x - point.x)
    return Math.abs(((turn + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)
  })
  assert.ok(Math.max(...turns) < 0.6)
})

test("a ground that reaches the edge of the map is closed there", () => {
  const [{ rings }] = settle([land(square(0, 0, 30, 30))])
  assert.equal(rings.length, 1)
  assert.ok(rings[0].every(({ x, y }) => x > -2 && y > -2))
})

test("a ground is deepest in its middle and has no depth outside", () => {
  const [ground] = settle([land(square(20, 20, 60, 60))])
  assert.ok(deep(ground, 40, 40) > 0.99)
  assert.ok(deep(ground, 16.5, 40) < 0.5)
  assert.equal(deep(ground, 80, 80), 0)
})
