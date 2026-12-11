import assert from "node:assert/strict"
import { test } from "node:test"
import {
  ARCANA_PAGE_SLOTS,
  addArcana,
  arcanaChoices,
  arcanaPlaced,
  arcanaRoom,
  clearArcanaColor,
  fillArcana,
  fitArcanaPage,
  openArcanaColor,
  removeArcana,
  wholeArcanaPage,
} from "../src/lib/arcana-page.ts"

const COLORS = { r1: "RED", r2: "RED", r3: "RED", p1: "PURPLE", g1: "GREEN", x: "GOLD" }
const colorOf = (id) => COLORS[id]
const POOL = Object.keys(COLORS).map((id) => ({ id }))
const ids = (entries) => entries.map((entry) => entry.id)

test("a color takes no more pieces than its ten slots", () => {
  const page = addArcana([{ id: "r1", count: 7 }], colorOf, "r2", 5)
  assert.deepEqual(page, [
    { id: "r1", count: 7 },
    { id: "r2", count: 3 },
  ])
})

test("filling an arcana takes every free slot of its color", () => {
  const page = fillArcana([{ id: "r1", count: 4 }], colorOf, "r2")
  assert.equal(arcanaPlaced(page, colorOf, "RED"), ARCANA_PAGE_SLOTS)
  assert.equal(arcanaRoom(page, colorOf, "RED"), 0)
})

test("a color with room offers all its arcana", () => {
  const page = [{ id: "r1", count: 9 }]
  assert.deepEqual(ids(arcanaChoices(POOL, page, colorOf, "RED", (entry) => entry.id)), ["r1", "r2", "r3"])
})

test("a full color offers only the arcana placed on it", () => {
  const page = [
    { id: "r1", count: 6 },
    { id: "r3", count: 4 },
  ]
  assert.deepEqual(ids(arcanaChoices(POOL, page, colorOf, "RED", (entry) => entry.id)), ["r1", "r3"])
})

test("taking a piece off a full color offers its other arcana again", () => {
  const page = removeArcana([{ id: "r1", count: 10 }], "r1")
  assert.deepEqual(ids(arcanaChoices(POOL, page, colorOf, "RED", (entry) => entry.id)), ["r1", "r2", "r3"])
})

test("an arcana taken down to nothing leaves the page", () => {
  assert.deepEqual(removeArcana([{ id: "p1", count: 2 }], "p1", 2), [])
})

test("the next color to fill skips the full ones and comes round", () => {
  const page = [
    { id: "r1", count: 10 },
    { id: "g1", count: 10 },
  ]
  assert.equal(openArcanaColor(page, colorOf, "GREEN"), "PURPLE")
  assert.equal(openArcanaColor([...page, { id: "p1", count: 10 }], colorOf), null)
})

test("a page is whole once each color holds ten", () => {
  const page = [
    { id: "r1", count: 10 },
    { id: "p1", count: 10 },
    { id: "g1", count: 9 },
  ]
  assert.equal(wholeArcanaPage(page, colorOf), false)
  assert.equal(wholeArcanaPage(addArcana(page, colorOf, "g1"), colorOf), true)
})

test("a page read from elsewhere drops what no color can hold", () => {
  const page = fitArcanaPage(
    [
      { id: "r1", count: 8 },
      { id: "x", count: 3 },
      { id: "r2", count: 8 },
    ],
    colorOf,
  )
  assert.deepEqual(page, [
    { id: "r1", count: 8 },
    { id: "r2", count: 2 },
  ])
})

test("clearing a color keeps the other colors", () => {
  const page = clearArcanaColor(
    [
      { id: "r1", count: 10 },
      { id: "p1", count: 3 },
    ],
    colorOf,
    "RED",
  )
  assert.deepEqual(page, [{ id: "p1", count: 3 }])
})
