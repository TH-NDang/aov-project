import assert from "node:assert/strict"
import { test } from "node:test"
import { addArcana, type ArcanaPiece } from "@aov/ui/lib/arcana-page"
import {
  byColor,
  colorsOf,
  pageTotals,
  readArcanaPage,
  writeArcanaPage,
  type PageArcana,
} from "../src/features/warehouse/build/arcana-page-model.ts"

const ARCANA: PageArcana[] = [
  { code: "red-attack", color: "RED", stats: [{ key: "physical-attack", value: 3.2, unit: null }] },
  {
    code: "red-lifesteal",
    color: "RED",
    stats: [
      { key: "physical-attack", value: 2.5, unit: null },
      { key: "physical-lifesteal", value: 0.5, unit: "%" },
    ],
  },
  { code: "red-critical", color: "RED", stats: [{ key: "critical-chance", value: 1.6, unit: "%" }] },
  { code: "purple-speed", color: "PURPLE", stats: [{ key: "movement-speed", value: 1, unit: "%" }] },
  { code: "purple-health", color: "PURPLE", stats: [{ key: "max-health", value: 75, unit: null }] },
  { code: "green-pierce", color: "GREEN", stats: [{ key: "armor-penetration", value: 6.4, unit: null }] },
]

const colorOf = colorsOf(ARCANA)
/** A page built by placing each arcana in turn. */
const built = (...pieces: [string, number][]) =>
  pieces.reduce<ArcanaPiece[]>((page, [code, count]) => addArcana(page, colorOf, code, count), [])

test("a page written to the address reads back the same, and an edited link cannot overfill or name unknown arcana", () => {
  const page = built(["red-attack", 9], ["purple-speed", 1])

  assert.equal(writeArcanaPage(page), "red-attack*9,purple-speed")
  assert.deepEqual(readArcanaPage(writeArcanaPage(page), ARCANA), page)
  assert.deepEqual(readArcanaPage("red-attack*8,red-lifesteal*8,missing*3,green-pierce*x", ARCANA), [
    { id: "red-attack", count: 8 },
    { id: "red-lifesteal", count: 2 },
  ])
})

test("the totals add every stat over its pieces, rounded as the game writes them, in the shared stat order", () => {
  const page = built(["red-lifesteal", 7], ["red-attack", 3], ["purple-speed", 10])

  assert.deepEqual(pageTotals(page, ARCANA), [
    { key: "physical-attack", unit: null, value: 27.1 },
    { key: "movement-speed", unit: "%", value: 10 },
    { key: "physical-lifesteal", unit: "%", value: 3.5 },
  ])
})

test("the summary lists the pieces red, purple, then green, whatever order they were placed in", () => {
  const page = built(["green-pierce", 2], ["purple-speed", 1], ["red-lifesteal", 1], ["red-attack", 1])

  assert.deepEqual(
    byColor(page, ARCANA).map((piece) => piece.id),
    ["red-lifesteal", "red-attack", "purple-speed", "green-pierce"],
  )
})

test("within a color, arcana that look alike sit together in the game's order, whatever order they were placed in", () => {
  const page = built(
    ["red-attack", 2],
    ["purple-speed", 2],
    ["red-critical", 2],
    ["purple-health", 2],
    ["red-lifesteal", 2],
  )

  assert.deepEqual(
    byColor(page, ARCANA).map((piece) => piece.id),
    ["red-critical", "red-attack", "red-lifesteal", "purple-health", "purple-speed"],
  )
})
