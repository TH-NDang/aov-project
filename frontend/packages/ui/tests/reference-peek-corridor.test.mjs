import assert from "node:assert/strict"
import { test } from "node:test"
import { corridorShape, insideHull } from "../src/hooks/use-reference-peek.ts"

/** A card 300px wide above a name whose top edge the pointer left at (200, 300). */
const card = { left: 100, right: 400, top: 100, bottom: 290, width: 300, height: 190 }
const shape = corridorShape({ x: 200, y: 300 }, card)

test("a pointer between a name and its card is on its way to the card", () => {
  assert.ok(insideHull(shape, { x: 210, y: 295 }))
  assert.ok(insideHull(shape, { x: 380, y: 291 }), "even when it heads for a far corner of the card")
})

test("a pointer that moves away from the card is not on its way to it", () => {
  assert.equal(insideHull(shape, { x: 200, y: 320 }), false, "below the name")
  assert.equal(insideHull(shape, { x: 60, y: 300 }), false, "along the line, away to the side")
})

test("a hand that wobbles where it left the name is forgiven", () => {
  assert.ok(insideHull(shape, { x: 205, y: 304 }))
})
