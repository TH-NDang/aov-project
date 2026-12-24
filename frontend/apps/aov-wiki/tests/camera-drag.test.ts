import assert from "node:assert/strict"
import { test } from "node:test"
import { dragOf, toolAfter } from "../src/features/modes/map/relief/camera-drag.ts"

test("a drag turns the whole map, whatever tool or button is used", () => {
  for (const tool of ["turn", "move"] as const)
    for (const other of [false, true]) assert.equal(dragOf({ zoom: 1, tool, other }), "turn")
})

test("a drag over a closer map does what the tool says, and the right button the other", () => {
  assert.equal(dragOf({ zoom: 2, tool: "turn", other: false }), "turn")
  assert.equal(dragOf({ zoom: 2, tool: "move", other: false }), "move")
  assert.equal(dragOf({ zoom: 2, tool: "turn", other: true }), "move")
  assert.equal(dragOf({ zoom: 2, tool: "move", other: true }), "turn")
})

test("who turned the whole map with the mouse goes on turning it once closer", () => {
  assert.equal(toolAfter({ tool: "move", picked: false, zoom: 1, touch: false }), "turn")
})

test("a tool the reader picked stays, and a finger does not change it", () => {
  assert.equal(toolAfter({ tool: "move", picked: true, zoom: 1, touch: false }), "move")
  assert.equal(toolAfter({ tool: "move", picked: false, zoom: 1, touch: true }), "move")
  assert.equal(toolAfter({ tool: "move", picked: false, zoom: 2, touch: false }), "move")
})
