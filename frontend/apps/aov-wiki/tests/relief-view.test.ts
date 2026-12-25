import assert from "node:assert/strict"
import { test } from "node:test"
import {
  between,
  cameraOf,
  clampView,
  eyeOf,
  groundAt,
  homeView,
  overhead,
  nearest,
  project,
  viewWith,
  type ReliefView,
} from "../src/features/modes/map/relief/relief-view.ts"

const near = (actual: number, expected: number, within = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= within, `${actual} is within ${within} of ${expected}`)
const CORNERS = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
] as const

test("the whole map fits in the picture from every side, on a wide and on a narrow screen", () => {
  for (const aspect of [0.8, 1, 1.75, 2.2])
    for (const turn of [0, 45, 90, -130]) {
      const camera = cameraOf({ ...homeView(aspect), turn }, aspect)
      for (const [x, y] of CORNERS) {
        const seen = project(camera, x, y)
        assert.ok(seen.x >= 0 && seen.x <= 1 && seen.y >= 0 && seen.y <= 1, `${x},${y} at ${aspect} turned ${turn}`)
      }
    }
})

test("the blue base stands at the bottom left and the red base at the top right", () => {
  const camera = cameraOf(homeView(1.6), 1.6)
  const [blue, red] = [project(camera, 8, 92), project(camera, 92, 8)]
  assert.ok(blue.x < 0.5 && blue.y > 0.5)
  assert.ok(red.x > 0.5 && red.y < 0.5)
})

test("a point of the picture leads back to the place it shows", () => {
  const camera = cameraOf({ turn: 30, tilt: 50, zoom: 2.5, x: 33, y: 28, aside: 0, below: 0 }, 1.4)
  const place = groundAt(camera, project(camera, 36, 25))!
  near(place.x, 36)
  near(place.y, 25)
})

test("zooming at the pointer keeps the place under it", () => {
  const view: ReliefView = { turn: 15, tilt: 55, zoom: 2.4, x: 50, y: 50, aside: 0, below: 0 }
  const at = { x: 0.7, y: 0.4 }
  const place = groundAt(cameraOf(view, 1.5), at)!
  const seen = project(cameraOf(viewWith({ ...view, zoom: 3 }, place, at, 1.5), 1.5), place.x, place.y)
  near(seen.x, at.x)
  near(seen.y, at.y)
})

test("a view never leaves the map or goes under the ground", () => {
  const view = clampView({ turn: 270, tilt: 5, zoom: 40, x: -30, y: 400, aside: 0, below: 0 })
  assert.equal(view.turn, -90)
  assert.equal(view.tilt, 30)
  assert.equal(view.zoom, 5)
  assert.ok(view.x > 0 && view.y < 100)
})

test("moving between two views turns the short way round", () => {
  const from: ReliefView = { turn: 170, tilt: 40, zoom: 1, x: 50, y: 50, aside: 0, below: 0 }
  const to: ReliefView = { turn: -170, tilt: 60, zoom: 4, x: 30, y: 70, aside: 0, below: 0 }
  assert.deepEqual(between(from, to, 0), from)
  const half = between(from, to, 0.5)
  near(half.turn, 180)
  near(half.zoom, 2)
  near(between(from, to, 1).turn, 190)
})

test("the camera stands over the side the reader looks from", () => {
  const [x, y, height] = eyeOf(cameraOf(homeView(1.6), 1.6))
  near(x, 50, 0.5)
  assert.ok(y > 100, "south of the map")
  assert.ok(height > 0)
})

test("a body's head shows above its spot from any side and from overhead", () => {
  for (const turn of [0, 70, -140])
    for (const tilt of [35, 90]) {
      const camera = cameraOf({ ...homeView(1.6), turn, tilt }, 1.6)
      const [foot, head] = [project(camera, 50, 50), overhead(camera, 50, 50, 7)]
      const lean = (head.x - foot.x) * 1.6
      near(lean, 0, 0.012)
      assert.ok(foot.y - head.y > 0.03, `turned ${turn}, tilted ${tilt}: ${foot.y - head.y}`)
    }
})

test("a view moved aside keeps its size and shows every place that much further over", () => {
  const view: ReliefView = { turn: 0, tilt: 50, zoom: 1, x: 50, y: 50, aside: 0, below: 0 }
  const [still, moved] = [cameraOf(view, 1.5), cameraOf({ ...view, aside: -0.08 }, 1.5)]
  for (const [x, y] of [
    [10, 90],
    [60, 60],
  ] as const) {
    const [before, after] = [project(still, x, y), project(moved, x, y)]
    assert.ok(Math.abs(after.x - before.x + 0.08) < 1e-6 && Math.abs(after.y - before.y) < 1e-6)
  }
})

test("a view moves aside only so far that the map stays in the picture", () => {
  const view: ReliefView = { turn: 0, tilt: 50, zoom: 1, x: 50, y: 50, aside: -2, below: 0 }
  assert.ok(clampView(view).aside > -0.2)
})

test("a press takes the nearest thing within reach and nothing beside all of them", () => {
  const [width, height] = [1000, 700]
  const matrix = cameraOf(homeView(width / height), width / height)
  const [first, second] = [
    { x: 50, y: 50 },
    { x: 53, y: 50 },
  ]
  const over = project(matrix, second!.x, second!.y, 1)
  const at = { x: over.x * width - 3, y: over.y * height + 4 }
  const things = [first!, second!]
  assert.equal(nearest(things, { matrix, width, height }, at, { up: 1, reach: 18 }), second)
  assert.equal(nearest(things, { matrix, width, height }, { ...at, y: at.y + 60 }, { up: 1, reach: 18 }), undefined)
})

test("the whole map stands clear above what covers the foot of the picture", () => {
  for (const [aspect, below] of [
    [1.2, 0.25],
    [1.7, 0.35],
  ] as const) {
    const camera = cameraOf({ ...homeView(aspect), below }, aspect)
    for (const [x, y] of CORNERS) assert.ok(project(camera, x, y).y < 1 - below, `${x},${y} at ${aspect}`)
  }
})
