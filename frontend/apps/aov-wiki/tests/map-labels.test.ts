import assert from "node:assert/strict"
import { test } from "node:test"
import { placeLabels, type Box, type LabelSpec } from "../src/features/modes/map/map-labels.ts"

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
  const placed = placeLabels(board, [marker(250, 250, 38)], [label], 6)

  const box = boxOf(placed.get("giant"), label)
  assert.equal(box.x + box.width / 2, 250)
  assert.ok(box.y > 250 + 19)
})

test("a monster's name moves above its marker when another marker sits under it", () => {
  const label = monster("giant", 250, 250)
  const below = marker(250, 290)
  const placed = placeLabels(board, [marker(250, 250, 38), below], [label], 6)

  const box = boxOf(placed.get("giant"), label)
  assert.ok(!overlaps(box, below))
  assert.ok(box.y + box.height < 250)
})

test("an area's name leaves the marker on its middle and stays inside the area", () => {
  const outline = [
    { x: 100, y: 100 },
    { x: 400, y: 100 },
    { x: 400, y: 400 },
    { x: 100, y: 400 },
  ]
  const middle = marker(250, 250, 38)
  const label: LabelSpec = { kind: "area", id: "jungle", outline, width: 130, height: 16 }
  const placed = placeLabels(board, [middle], [label], 6)

  const box = boxOf(placed.get("jungle"), label)
  assert.ok(!overlaps(box, middle))
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  assert.ok(centre.x > 100 && centre.x < 400 && centre.y > 100 && centre.y < 400)
  assert.ok(Math.hypot(centre.x - 250, centre.y - 250) < 60)
})

test("an area's name never covers a monster's name placed before it", () => {
  const giant = monster("giant", 250, 240)
  const area: LabelSpec = {
    kind: "area",
    id: "jungle",
    outline: [
      { x: 150, y: 150 },
      { x: 350, y: 150 },
      { x: 350, y: 350 },
      { x: 150, y: 350 },
    ],
    width: 130,
    height: 16,
  }
  const placed = placeLabels(board, [marker(250, 240, 38)], [giant, area], 6)

  assert.ok(!overlaps(boxOf(placed.get("giant"), giant), boxOf(placed.get("jungle"), area)))
})

test("a note of the match opens beside what it points at, and moves up or down to leave another note readable", () => {
  const notes: LabelSpec[] = [
    { kind: "callout", id: "dragon", centre: { x: 230, y: 275 }, radius: 22, leftward: true, width: 100, height: 24 },
    { kind: "callout", id: "wave", centre: { x: 56, y: 296 }, radius: 12, leftward: false, width: 150, height: 38 },
  ]
  const corners = placeLabels({ ...board, width: 364, height: 364 }, [], notes, 1)
  const [dragon, wave] = notes.map((note) => boxOf(corners.get(note.id), note))
  assert.equal(dragon!.y + dragon!.height / 2, 275)
  assert.ok(dragon!.x + dragon!.width <= 230 - 22)
  assert.ok(wave!.x >= 56 + 12)
  assert.ok(!overlaps(dragon!, wave!))
})
