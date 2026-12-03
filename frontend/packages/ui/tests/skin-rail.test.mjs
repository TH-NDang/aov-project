import assert from "node:assert/strict"
import test from "node:test"
import { skinRailColumns } from "../src/lib/skin-rail.ts"

test("a few skins keep large thumbnails in rows of three", () => {
  assert.equal(skinRailColumns(2), 3)
  assert.equal(skinRailColumns(6), 3)
})

test("more skins get narrower columns so every row still ends with the picture", () => {
  assert.equal(skinRailColumns(15), 5)
  assert.equal(skinRailColumns(30), 7)
  assert.equal(skinRailColumns(40), 8)
})

test("no row is left with a single thumbnail when another column count avoids it", () => {
  // Four skins in rows of three would leave one alone.
  assert.equal(skinRailColumns(4), 4)
  assert.equal(skinRailColumns(7), 4)
})
