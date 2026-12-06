import assert from "node:assert/strict"
import test from "node:test"
import {
  bestOfScores,
  lineScore,
  matchPay,
  placeShare,
  placeSpan,
  prizeOrder,
  prizeTotal,
  scorePay,
  scoreTables,
  tableOf,
} from "../src/prize-lines.ts"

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

const aog = [
  { place: "1", amount: 1_000_000_000 },
  { place: "2", amount: 500_000_000 },
  { place: "3", amount: 200_000_000 },
  { place: "4", amount: 150_000_000 },
  { place: "5-6", amount: 60_000_000 },
  ...(
    [
      [1, [50, 40, 30, 20, 10, 0]],
      [2, [80, 65, 50, 30, 15, 0]],
    ] as const
  ).flatMap(([leg, amounts]) =>
    ["3-0", "3-1", "3-2", "2-3", "1-3", "0-3"].map((score, index) => ({
      stageCode: "GROUP",
      leg,
      score,
      amount: amounts[index] * 1_000_000,
    })),
  ),
  { award: "Finals MVP", amount: 50_000_000 },
]

test("a score line reads the games won, then lost", () => {
  assert.deepEqual(lineScore({ score: "3-1" }), [3, 1])
  assert.deepEqual(lineScore({ score: " 0 – 3 " }), [0, 3])
  assert.equal(lineScore({ score: "0-0" }), null)
  assert.equal(lineScore({ score: "win" }), null)
  assert.equal(lineScore({}), null)
})

test("the scores of matches are neither places nor awards, and only a ledger of the matches sums them", () => {
  const { places, awards, scores } = prizeOrder(aog)
  assert.equal(places.length, 5)
  assert.deepEqual(
    awards.map((line) => line.award),
    ["Finals MVP"],
  )
  assert.equal(scores.length, 12)
  assert.deepEqual(prizeTotal(aog), { sum: 1_970_000_000 + 50_000_000, whole: true })
})

test("teams that share a place share the lines of the places they span", () => {
  const lines = [
    { place: "5-6", amount: 60 },
    { place: "7-8", amount: 30 },
  ]
  assert.equal(placeShare(lines, "5–6"), 60)
  assert.equal(placeShare(lines, "6"), 60)
  assert.equal(placeShare(lines, "5-8"), 45)
  assert.equal(placeShare(lines, "9"), 0)
  assert.equal(placeShare(lines, null), 0)
})

test("score lines make a table for each leg of a stage, from the widest win to the widest loss", () => {
  const shuffled = [...aog].reverse()
  const tables = scoreTables(shuffled)
  assert.deepEqual(
    tables.map(({ stageCode, leg }) => `${stageCode}:${leg}`),
    ["GROUP:2", "GROUP:1"],
  )
  assert.deepEqual(
    tables[1]!.lines.map((line) => line.score),
    ["3-0", "3-1", "3-2", "2-3", "1-3", "0-3"],
  )
  assert.equal(tableOf(tables, "GROUP", 1), tables[1])
  const whole = scoreTables([{ stageCode: "GROUP", score: "2-0", amount: 5 }])
  assert.equal(tableOf(whole, "GROUP", 2), whole[0], "a stage's table pays in every leg without one of its own")
  assert.equal(tableOf(whole, "PLAYOFFS", 1), undefined)
})

test("a match of a best-of ends with the games its winner needs, and pays its two teams together", () => {
  assert.deepEqual(bestOfScores(5), [
    [3, 0],
    [3, 1],
    [3, 2],
  ])
  assert.deepEqual(bestOfScores(1), [[1, 0]])
  assert.deepEqual(bestOfScores(2), [[2, 0]])
  const [second, first] = scoreTables([...aog].reverse())
  assert.deepEqual(matchPay(first!, 5), { least: 50_000_000, most: 50_000_000 })
  assert.deepEqual(matchPay(second!, 5), { least: 80_000_000, most: 80_000_000 })
  assert.equal(scorePay(first!, 3, 1), 40_000_000)
  assert.equal(scorePay(first!, 2, 0), 0)
  const uneven = scoreTables([
    { stageCode: "GROUP", score: "3-0", amount: 50 },
    { stageCode: "GROUP", score: "3-2", amount: 30 },
    { stageCode: "GROUP", score: "2-3", amount: 30 },
  ])
  assert.deepEqual(matchPay(uneven[0]!, 5), { least: 0, most: 60 })
})
