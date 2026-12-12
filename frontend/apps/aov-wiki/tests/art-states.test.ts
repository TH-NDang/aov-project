import assert from "node:assert/strict"
import { test } from "node:test"
import {
  ART_STATE_HOLD_MS,
  ART_STATE_TURN_MS,
  artLookKey,
  artStateOffset,
  indexArtLooks,
  nextArtState,
} from "../src/lib/art-states.ts"

const look = (heroId: string, skinKey: string | null, count: number) => ({
  heroId,
  skinKey,
  states: Array.from({ length: count }, (_, index) => ({ label: `State ${index + 1}` })),
})

test("a hero's own look and its skins' looks are found apart", () => {
  const index = indexArtLooks([look("mage", null, 2), look("mage", "spring", 3)])
  assert.equal(index.get(artLookKey("mage"))?.look.states.length, 2)
  assert.equal(index.get(artLookKey("mage", null))?.look.skinKey, null)
  assert.equal(index.get(artLookKey("mage", "spring"))?.look.states.length, 3)
  assert.equal(index.get(artLookKey("mage", "winter")), undefined)
})

test("a look with one state has nothing to switch to", () => {
  const index = indexArtLooks([look("marksman", null, 1), look("mage", null, 2)])
  assert.equal(index.has(artLookKey("marksman")), false)
  assert.equal(index.get(artLookKey("mage"))?.offset, 0)
})

test("neighbouring looks turn half a cycle apart", () => {
  const index = indexArtLooks([look("mage", null, 2), look("marksman", null, 2), look("tank", null, 2)])
  const half = (ART_STATE_HOLD_MS + ART_STATE_TURN_MS) / 2
  assert.deepEqual(
    [...index.values()].map(({ offset }) => offset),
    [0, half, 0],
  )
  for (let place = 0; place < 9; place++) {
    const offset = artStateOffset(place)
    assert.ok(offset >= 0 && offset < ART_STATE_HOLD_MS)
  }
})

test("moving on sweeps one way and coming back to the first state sweeps the other", () => {
  assert.deepEqual(nextArtState(0, 2), { index: 1, way: "on" })
  assert.deepEqual(nextArtState(1, 2), { index: 0, way: "back" })
  assert.deepEqual(nextArtState(1, 3), { index: 2, way: "on" })
  assert.deepEqual(nextArtState(2, 3), { index: 0, way: "back" })
})
