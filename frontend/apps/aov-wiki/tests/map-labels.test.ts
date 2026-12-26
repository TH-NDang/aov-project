import assert from "node:assert/strict"
import { test } from "node:test"
import { arrowOf, placeLabels, type Box, type LabelSpec } from "../src/features/modes/map/map-labels.ts"

const board: Box = { x: 0, y: 0, width: 500, height: 500 }
const marker = (x: number, y: number, size = 28): Box => ({
  x: x - size / 2,
  y: y - size / 2,
  width: size,
  height: size,
})
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const boxOf = (corner: { x: number; y: number } | undefined, label: LabelSpec): Box => {
  assert.ok(corner, `${label.id} was placed`)
  return { ...corner, width: label.width, height: label.height }
}

const monster = (id: string, x: number, y: number): LabelSpec => ({
  kind: "marker",
  id,
  centre: { x, y },
  radius: 19,
  width: 110,
  height: 16,
})

test("a monster's name hangs under its marker when nothing is there", () => {
  const label = monster("giant", 250, 250)
  const placed = placeLabels(board, [marker(250, 250, 38)], [label])

  const box = boxOf(placed.get("giant"), label)
  assert.equal(box.x + box.width / 2, 250)
  assert.ok(box.y > 250 + 19)
})

test("a monster's name moves above its marker when another marker sits under it", () => {
  const label = monster("giant", 250, 250)
  const below = marker(250, 290)
  const placed = placeLabels(board, [marker(250, 250, 38), below], [label])

  const box = boxOf(placed.get("giant"), label)
  assert.ok(!overlaps(box, below))
  assert.ok(box.y + box.height < 250)
})

test("a note of the match opens beside what it points at, and moves up or down to leave another note readable", () => {
  const notes: LabelSpec[] = [
    { kind: "callout", id: "dragon", centre: { x: 230, y: 275 }, radius: 22, leftward: true, width: 100, height: 24 },
    { kind: "callout", id: "wave", centre: { x: 56, y: 296 }, radius: 12, leftward: false, width: 150, height: 38 },
  ]
  const corners = placeLabels({ ...board, width: 364, height: 364 }, [], notes)
  const [dragon, wave] = notes.map((note) => boxOf(corners.get(note.id), note))
  assert.equal(dragon!.y + dragon!.height / 2, 275)
  assert.ok(dragon!.x + dragon!.width <= 230 - 22)
  assert.ok(wave!.x >= 56 + 12)
  assert.ok(!overlaps(dragon!, wave!))
})

const river: LabelSpec = {
  kind: "ground",
  id: "river",
  centres: [
    { x: 100, y: 100 },
    { x: 300, y: 100 },
  ],
  width: 60,
  height: 20,
}

test("the name of a ground moves on to its next place when a marker stands on the first", () => {
  const corner = placeLabels(board, [marker(100, 100)], [river]).get("river")
  assert.deepEqual(corner, { x: 270, y: 90 })
})

test("the name of a ground stays away when markers stand on all of its places", () => {
  assert.ok(!placeLabels(board, [marker(100, 100), marker(300, 100)], [river]).has("river"))
})

test("a name keeps its corner in the same view when what pushed it there is gone", () => {
  const label = monster("giant", 250, 250)
  const own = marker(250, 250, 38)
  const pushed = placeLabels(board, [own, marker(250, 290)], [label])
  assert.deepEqual(placeLabels(board, [own], [label], pushed).get("giant"), pushed.get("giant"))
})

test("a name leaves its corner when a marker comes to it", () => {
  const label = monster("giant", 250, 250)
  const own = marker(250, 250, 38)
  const under = placeLabels(board, [own], [label])
  const visitor = marker(250, 285)
  const placed = placeLabels(board, [own, visitor], [label], under)
  assert.ok(!overlaps(boxOf(placed.get("giant"), label), visitor))
})

test("a name would rather touch a marker than lie under a note", () => {
  const label = monster("giant", 250, 250)
  const own = marker(250, 250, 38)
  const note: Box = { x: 150, y: 270, width: 200, height: 24 }
  const placed = placeLabels(board, [own, marker(250, 212, 10)], [label], new Map(), [note])
  assert.ok(!overlaps(boxOf(placed.get("giant"), label), note))
})

test("the arrow of a note leaves the edge that faces its place and stops short of it", () => {
  const note = { width: 100, height: 20 }
  assert.deepEqual(arrowOf({ x: 40, y: -10 }, note), { from: { x: 0, y: 10 }, long: 27, turn: 180 })
  assert.deepEqual(arrowOf({ x: -50, y: 40 }, note), { from: { x: 50, y: 0 }, long: 27, turn: -90 })
})

test("a note that lies on its place has no arrow", () => {
  assert.equal(arrowOf({ x: -50, y: -10 }, { width: 100, height: 20 }).long, 0)
})
