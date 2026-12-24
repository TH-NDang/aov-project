import assert from "node:assert/strict"
import { test } from "node:test"
import { dragOf, isTwist, pairMeans, twistOf, type Pair } from "../src/features/modes/map/relief/camera-drag.ts"

/** Two fingers at these places, in pixels. */
const at = (ax: number, ay: number, bx: number, by: number): Pair => [
  { x: ax, y: ay },
  { x: bx, y: by },
]
const level = at(100, 300, 220, 300)

test("a drag turns the whole map, whatever tool or key is used", () => {
  for (const tool of ["turn", "move"] as const)
    for (const held of [false, true]) assert.equal(dragOf({ zoom: 1, tool, held }), "turn")
})

test("a drag over a closer map does what the tool says", () => {
  assert.equal(dragOf({ zoom: 2, tool: "turn", held: false }), "turn")
  assert.equal(dragOf({ zoom: 2, tool: "move", held: false }), "move")
})

test("a held key or the right button turns a closer map with either tool", () => {
  assert.equal(dragOf({ zoom: 2, tool: "move", held: true }), "turn")
  assert.equal(dragOf({ zoom: 2, tool: "turn", held: true }), "turn")
})

test("two fingers that have hardly moved mean nothing yet", () => {
  assert.equal(pairMeans(level, at(102, 303, 221, 302)), null)
})

test("two fingers side by side going up or down together tilt the map", () => {
  assert.equal(pairMeans(level, at(101, 280, 221, 284)), "tilt")
  assert.equal(pairMeans(level, at(100, 325, 219, 318)), "tilt")
})

test("the first finger to go up waits for the other before it counts as a turn", () => {
  assert.equal(pairMeans(level, at(100, 288, 220, 300)), null)
  assert.equal(pairMeans(level, at(100, 270, 220, 300)), "pinch")
})

test("fingers going apart, together, sideways or round bring the map closer and turn it", () => {
  assert.equal(pairMeans(level, at(80, 300, 240, 300)), "pinch")
  assert.equal(pairMeans(level, at(120, 302, 200, 299)), "pinch")
  assert.equal(pairMeans(level, at(130, 301, 250, 302)), "pinch")
  assert.equal(pairMeans(level, at(102, 280, 218, 320)), "pinch")
})

test("fingers one above the other never tilt, since going up together is how they move the map", () => {
  assert.equal(pairMeans(at(200, 200, 205, 340), at(200, 180, 205, 320)), "pinch")
})

test("a pinch that is not quite straight does not turn the map", () => {
  assert.equal(isTwist(level, at(90, 296, 230, 304)), false)
  assert.equal(isTwist(level, at(110, 280, 210, 320)), true)
})

test("the twist between two fingers goes the short way round", () => {
  assert.equal(Math.round(twistOf(at(0, 0, -100, 4), at(0, 0, -100, -4))), 5)
})
