import assert from "node:assert/strict"
import { test } from "node:test"
import { arcanaPageLevel, arcanaPageTotals, formatArcanaTotal } from "../src/lib/arcana-totals.ts"

const STATS = {
  "red-attack": [{ key: "physical-attack", value: 3.2, unit: null }],
  "red-lifesteal": [
    { key: "physical-attack", value: 2.5, unit: null },
    { key: "physical-lifesteal", value: 0.5, unit: "%" },
  ],
  "purple-speed": [{ key: "movement-speed", value: 1, unit: "PERCENT" }],
}
const statsOf = (id) => STATS[id]

test("the totals add every stat over its pieces, rounded as the game writes them, in the shared stat order", () => {
  const page = [
    { id: "red-lifesteal", count: 7 },
    { id: "red-attack", count: 3 },
    { id: "purple-speed", count: 10 },
    { id: "unknown", count: 10 },
  ]

  assert.deepEqual(arcanaPageTotals(page, statsOf), [
    { key: "physical-attack", unit: null, value: 27.1 },
    { key: "movement-speed", unit: "%", value: 10 },
    { key: "physical-lifesteal", unit: "%", value: 3.5 },
  ])
})

test("a total reads as the game writes it, with its sign and a percent sign where it is one", () => {
  assert.equal(formatArcanaTotal({ key: "physical-attack", unit: null, value: 27.1 }), "+27.1")
  assert.equal(formatArcanaTotal({ key: "movement-speed", unit: "PERCENT", value: 10 }), "+10%")
})

test("the page level counts each piece at its tier, as the number in the game's ring", () => {
  const tiers = { "red-attack": 3, "purple-speed": 3, "green-armor": 2 }
  const tierOf = (id) => tiers[id]

  assert.equal(
    arcanaPageLevel(
      [
        { id: "red-attack", count: 10 },
        { id: "purple-speed", count: 10 },
        { id: "green-armor", count: 5 },
        { id: "unknown", count: 5 },
      ],
      tierOf,
    ),
    70,
  )
})
