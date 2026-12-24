import assert from "node:assert/strict"
import test from "node:test"
import { inside } from "../src/lib/battle-map.ts"
import { halfOf, litWays, rolesOf } from "../src/lib/map-roles.ts"
import { content, object } from "./fixtures/lanes-map.mjs"

const base = object("base", { glyph: "BASE", positions: [{ key: "blue", side: "BLUE", x: 10, y: 90 }] })
const roaming = (code, glyph, ...places) => ({
  code,
  glyph,
  name: code,
  path: [],
  heroCodes: [],
  positions: places.map(([x, y]) => ({ x, y })),
})
/** A wall that closes the straight way from the base up, open at its right end. */
const wall = [
  { x: 0, y: 70 },
  { x: 40, y: 70 },
  { x: 40, y: 74 },
  { x: 0, y: 74 },
]
const map = (...lanes) => ({
  objects: [...content.objects, base],
  terrain: [{ kind: "WALL", outline: wall }],
  lanes,
})
const longest = (way) => Math.max(...way.slice(1).map((to, at) => Math.hypot(to.x - way[at].x, to.y - way[at].y)))

test("the role of a lane has one place, on the lane, with the lane as its way", () => {
  const low = { ...content.lanes[2], positions: [{ x: 60, y: 90 }] }
  const [{ spots }] = rolesOf(map(low))
  assert.equal(spots.length, 1)
  assert.deepEqual(spots[0].way[0], low.path[0])
  assert.ok(Math.abs(spots[0].place.x - 60) < 0.01 && spots[0].place.y === 96)
})

test("a role that roams has a way of its own to each place it may take", () => {
  const [{ lane, spots }] = rolesOf(map(roaming("support", "SUPPORT", [60, 60], [40, 40])))
  assert.equal(lane.code, "support")
  assert.deepEqual(
    spots.map(({ place }) => place),
    [
      { x: 60, y: 60 },
      { x: 40, y: 40 },
    ],
  )
  for (const { way, place } of spots) {
    assert.deepEqual(way[0], { x: 10, y: 90 })
    assert.deepEqual(way.at(-1), place)
    assert.ok(longest(way) < 3)
  }
})

test("a way goes around a wall and past a tower, not through them", () => {
  const [{ spots }] = rolesOf(map(roaming("jungle", "JUNGLE", [10, 60])))
  const { way } = spots[0]
  assert.ok(way.every((point) => !inside(point, wall)))
  assert.ok(way.some(({ x }) => x > 40))
  const towers = content.objects.flatMap(({ glyph, positions }) => (glyph === "TOWER" ? positions : []))
  assert.ok(way.every((point) => towers.every(({ x, y }) => Math.hypot(point.x - x, point.y - y) > 1.4)))
})

test("a role keeps its place on a map that shows no base", () => {
  const [{ spots }] = rolesOf({ ...map(roaming("jungle", "JUNGLE", [20, 60])), objects: [] })
  assert.deepEqual(spots, [{ place: { x: 20, y: 60 }, way: [{ x: 20, y: 60 }] }])
})

test("a role without a place stands nowhere", () => {
  assert.deepEqual(rolesOf(map(roaming("jungle", "JUNGLE")))[0].spots, [])
})

test("the middle lane parts the places of a role into the Caesar and the Dragon half", () => {
  assert.equal(halfOf({ x: 22, y: 51 }), "caesar")
  assert.equal(halfOf({ x: 60, y: 75 }), "dragon")
})

test("with one place picked the ways to the others are marked, without one all are alike", () => {
  const [role] = rolesOf(map(roaming("support", "SUPPORT", [60, 60], [40, 40])))
  const others = (picked) => litWays(role, picked).map(({ other }) => other)
  assert.deepEqual(others(1), [true, false])
  assert.deepEqual(others(), [false, false])
})
