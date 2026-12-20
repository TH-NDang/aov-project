import assert from "node:assert/strict"
import { test } from "node:test"
import { foldRows } from "../src/lib/fold-rows.ts"

/** Six boxes in three columns: two rows, then a third, 200px apart. */
const grid = ["v6", "v5", "v4", "v3", "v2", "v1"].map((key, index) => ({ key, top: Math.floor(index / 3) * 200 }))
const tall = [...grid, ...["w3", "w2", "w1"].map((key) => ({ key, top: 400 }))]

test("a frame of no more rows than shown does not fold", () => {
  assert.equal(foldRows(grid, { start: null, end: 380 }), null)
})

test("a frame that would fold away a single box shows it", () => {
  const nine = [...grid, { key: "w1", top: 400 }]
  assert.equal(foldRows(nine, { start: null, end: 580 }), null)
})

test("a fold shows the first two rows and the edge of the next one", () => {
  assert.deepEqual(foldRows(tall, { start: null, end: 580 }), { top: 0, height: 476, hidden: 3, below: true })
})

test("a fold starts at the row of the box asked for, keeping the name of its part over it", () => {
  assert.deepEqual(foldRows(tall, { start: "v2", end: 580, headOver: () => 28 }), {
    top: 164,
    height: 416,
    hidden: 3,
    below: false,
  })
})

test("a fold asked for on the last row still shows two rows", () => {
  const fold = foldRows(tall, { start: "w1", end: 580 })
  assert.equal(fold?.top, 192)
  assert.equal(fold?.below, false)
})
