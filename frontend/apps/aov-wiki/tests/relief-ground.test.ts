import assert from "node:assert/strict"
import { test } from "node:test"
import { buildGround, heightAt, readHeights, towards } from "../src/features/modes/map/relief/relief-ground.ts"

const relief = (size: number, bytes: number[], rest = {}) => ({
  pictures: [],
  margin: 0,
  size,
  low: -1,
  high: 4,
  heights: Buffer.from(bytes).toString("base64"),
  ...rest,
})

test("heights are read between the lowest and the highest, and between the points of the grid", () => {
  const heights = readHeights(relief(2, [0, 255, 0, 255]))!
  assert.equal(heightAt(heights, 25, 25), -1)
  assert.equal(heightAt(heights, 75, 75), 4)
  assert.equal(heightAt(heights, 50, 50), 1.5)
  assert.equal(heightAt(heights, 0, 0), -1, "outside the grid the nearest point counts")
})

test("a broken grid gives no ground", () => {
  assert.equal(readHeights(relief(3, [0, 1, 2])), null)
  assert.equal(readHeights({ ...relief(2, []), heights: "%%%" }), null)
})

test("the first camera misses the back of a rock, so the second picture colours it", () => {
  const size = 41
  const middle = Math.floor(size / 2)
  const bytes = Array.from({ length: size * size }, (_, index) => {
    const [row, column] = [Math.floor(index / size), index % size]
    return Math.max(Math.abs(row - middle), Math.abs(column - middle)) <= 3 ? 255 : 0
  })
  // A camera south of the map looking north: 100 units past its near edge and 60 up.
  const eye = [50, 200, 60]
  const camera = [1, 0, 0, -eye[0]!, 0, 0, 1, -eye[2]!, 0, 1, 0, -eye[1]!]
  const long = Math.hypot(eye[0]! - 10, eye[1]! - 20, eye[2]! - 3)
  const way = towards(camera)(10, 20, 3)
  way.forEach((value, axis) => assert.ok(Math.abs(value - (eye[axis]! - [10, 20, 3][axis]!) / long) < 1e-6))
  // A camera endlessly far away looks the same way at every point.
  const level = towards([1, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 1])
  level(70, 5, 1).forEach((value, axis) => assert.ok(Math.abs(value - [0, Math.SQRT1_2, Math.SQRT1_2][axis]!) < 1e-6))

  const { hidden, triangles, points } = buildGround(readHeights(relief(size, bytes))!, camera)
  assert.equal(points.length, size * size * 3)
  assert.equal(triangles.length, (size - 1) ** 2 * 6)
  const at = (row: number) => hidden[row * size + middle]!
  assert.ok(at(middle - 5) > 0.8, "just behind the rock")
  assert.equal(at(middle + 8), 0, "in front of the rock")
})
