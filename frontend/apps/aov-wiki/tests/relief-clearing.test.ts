import assert from "node:assert/strict"
import { test } from "node:test"
import type { MapContent, MapPoint, TerrainKind } from "@aov/ui/lib/battle-map"
import { clearBushes } from "../src/features/modes/map/relief/clearing.ts"

const box = (x: number, y: number, wide: number, tall = wide): MapPoint[] => [
  { x: x - wide / 2, y: y - tall / 2 },
  { x: x + wide / 2, y: y - tall / 2 },
  { x: x + wide / 2, y: y + tall / 2 },
  { x: x - wide / 2, y: y + tall / 2 },
]
const map = (...terrain: [TerrainKind, MapPoint[]][]) =>
  ({
    objects: [],
    lanes: [],
    terrain: terrain.map(([kind, outline]) => ({ kind, outline })),
  }) as unknown as MapContent

/** A relief of 200 by 200 points, half a percent apart, with every bush a hill of two. */
const size = 200
const hills = (content: MapContent) => ({
  size,
  margin: 0,
  values: Float32Array.from({ length: size * size }, (_, index) => {
    const [x, y] = [((index % size) + 0.5) / 2, (Math.floor(index / size) + 0.5) / 2]
    const on = content.terrain!.some(
      ({ outline: [low, , high] }) => x > low!.x && x < high!.x && y > low!.y && y < high!.y,
    )
    return on ? 2 : 0
  }),
})
const at = (cleared: Float32Array, x: number, y: number) => {
  const point = (Math.floor(y * 2) * size + Math.floor(x * 2)) * 4
  const [aside, down, high, share] = cleared.subarray(point, point + 4)
  return { x: x + aside!, y: y + down!, high: high!, share: share! }
}
const plain = () => [60, 120, 80] as const

test("a cleared bush lies flat and wears floor from beside it", () => {
  const content = map(["BUSH", box(50, 50, 4)])
  const { x, y, high, share } = at(clearBushes(content, hills(content), plain), 50, 50)
  assert.equal(share, 1)
  assert.equal(high, 0)
  assert.ok(Math.abs(x - 50) > 4 || Math.abs(y - 50) > 4, "none of the bush itself is shown again")
})

test("the ground away from the bushes stays as it is", () => {
  const content = map(["BUSH", box(50, 50, 4)])
  assert.equal(at(clearBushes(content, hills(content), plain), 60, 50).share, 0)
})

test("a bush in the river leaves water and not the grass on its bank", () => {
  const content = map(["RIVER", box(50, 50, 10, 60)], ["BUSH", box(50, 50, 4)])
  const { x } = at(clearBushes(content, hills(content), plain), 50, 50)
  assert.ok(Math.abs(x - 50) < 5)
})

test("the floor for a bush is taken where the ground has the colour of what lies around it", () => {
  const content = map(["BUSH", box(50, 50, 4)])
  const color = (x: number) => (x < 53.5 ? ([60, 120, 80] as const) : ([200, 180, 90] as const))
  const cleared = clearBushes(content, hills(content), color)
  assert.ok(at(cleared, 51, 50).x < 53.5)
})

test("a rock beside a bush keeps its height and its picture", () => {
  const content = map(["BUSH", box(50, 50, 4)], ["WALL", box(54.5, 50, 5)])
  const cleared = clearBushes(content, hills(content), plain)
  assert.equal(at(cleared, 53, 50).share, 0)
  assert.ok(at(cleared, 47.4, 50).share > 0.9)
})
