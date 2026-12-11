import assert from "node:assert/strict"
import { test } from "node:test"
import { faceShares } from "../src/lib/face-shares.ts"

test("every face shows when they all fit", () => {
  assert.deepEqual(faceShares([3, 2, 1], 12), [3, 2, 1])
  assert.deepEqual(faceShares([7], 7), [7])
})

test("a crowded row keeps one face per group and fills the room by size", () => {
  const shares = faceShares([10, 4, 1, 1], 7)
  assert.equal(
    shares.reduce((sum, count) => sum + count, 0),
    7,
  )
  assert.ok(shares.every((count) => count >= 1))
  assert.ok(shares[0] > shares[1])
  assert.deepEqual(faceShares([13, 8], 12), [7, 5])
})

test("more groups than room still shows one face for each", () => {
  assert.deepEqual(faceShares([2, 2, 2], 2), [1, 1, 1])
  assert.deepEqual(faceShares([0, 3], 2), [0, 2])
})
