import assert from "node:assert/strict"
import test from "node:test"
import { placeSpan, prizeOrder, prizeTotal } from "../src/prize-lines.ts"

const aic = [
  { place: "1", amount: 200_000 },
  { place: "2", amount: 100_000 },
  { place: "3", amount: 70_000 },
  { place: "4", amount: 30_000 },
  { place: "5-6", amount: 20_000 },
  { place: "7-8", amount: 11_000 },
  { place: "9-16", amount: 2_000 },
  { award: "Best lineup", amount: 3_000, each: "ROLE" as const },
  { award: "Final MVP", amount: 7_000 },
]

test("a place reads as one place or a range", () => {
  assert.deepEqual(placeSpan("5-6"), [5, 6])
  assert.deepEqual(placeSpan(" 9 – 16 "), [9, 16])
  assert.deepEqual(placeSpan("1"), [1, 1])
  assert.equal(placeSpan("6-5"), null)
  assert.equal(placeSpan("MVP"), null)
})

test("the lines of AIC 2026 add up to its 500,000 USD", () => {
  assert.deepEqual(prizeTotal(aic), { sum: 500_000, whole: true })
  assert.deepEqual(prizeTotal([{ award: "MVP", amount: 100, each: "PLAYER" }]), { sum: 0, whole: false })
})

test("places come in place order whatever order they were typed in", () => {
  const { places, awards } = prizeOrder([...aic].reverse())
  assert.deepEqual(
    places.map((line) => line.place),
    ["1", "2", "3", "4", "5-6", "7-8", "9-16"],
  )
  assert.deepEqual(
    awards.map((line) => line.award),
    ["Final MVP", "Best lineup"],
  )
})
