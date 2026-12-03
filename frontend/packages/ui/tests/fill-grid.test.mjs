import assert from "node:assert/strict"
import test from "node:test"
import { fillStyle } from "../src/lib/fill-grid.ts"

test("a grid fills its rows and never leaves one card alone on the last", () => {
  assert.deepEqual(fillStyle(11), { "--fill-2": 2, "--fill-3": 3, "--fill-4": 4 })
  assert.equal(fillStyle(4)["--fill-3"], 2)
  assert.equal(fillStyle(7)["--fill-3"], 3)
  assert.equal(fillStyle(1)["--fill-3"], 1)
})
