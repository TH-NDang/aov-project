import assert from "node:assert/strict"
import { test } from "node:test"
import { marketMark, marketMarksOf, namedMarkets } from "../src/lib/skin-markets.ts"

test("a skin the reader's market never got is marked so, whoever has it", () => {
  assert.equal(marketMark({ released: ["TH", "ID"], notReleased: ["VN"] }, "VN"), "not-here")
  assert.equal(marketMark({ released: [], notReleased: ["VN"] }, "VN"), "not-here")
  assert.equal(marketMark({ released: ["TH", "ID"], notReleased: ["VN"] }, "TH"), null)
})

test("a skin is only here once every other market is known to have never got it", () => {
  assert.equal(marketMark({ released: ["VN"], notReleased: ["ID", "TH", "TW"] }, "VN"), "only-here")
  assert.equal(marketMark({ released: ["VN"], notReleased: ["TH", "TW"] }, "VN"), null)
  assert.equal(marketMark({ released: ["VN"], notReleased: [] }, "VN"), null)
})

test("a skin with no market recorded carries no mark and names no market", () => {
  for (const markets of [null, undefined]) {
    assert.equal(marketMark(markets, "VN"), null)
    assert.equal(namedMarkets(markets, "VN"), null)
  }
  // Nothing recorded for the reader's own market says nothing about it.
  assert.equal(marketMark({ released: ["TH"], notReleased: [] }, "VN"), null)
})

test("the filter offers only the marks some skin carries", () => {
  const abroad = { markets: { released: ["TH"], notReleased: ["VN"] } }
  const home = { markets: { released: ["VN"], notReleased: ["TH", "TW", "ID"] } }
  assert.deepEqual(marketMarksOf([{}, { markets: null }], "VN"), [])
  assert.deepEqual(marketMarksOf([abroad, {}], "VN"), ["not-here"])
  assert.deepEqual(marketMarksOf([home, abroad], "VN"), ["not-here", "only-here"])
})

test("the markets are named in the reader's order, unless only the reader's own is known to have the skin", () => {
  assert.equal(namedMarkets({ released: ["VN"], notReleased: [] }, "VN"), null)
  assert.deepEqual(namedMarkets({ released: ["ID", "TH"], notReleased: ["VN"] }, "VN"), {
    released: ["TH", "ID"],
    notReleased: ["VN"],
  })
  assert.deepEqual(namedMarkets({ released: ["ID", "TW", "VN"], notReleased: ["TH"] }, "TW")?.released, [
    "TW",
    "VN",
    "ID",
  ])
  assert.deepEqual(namedMarkets({ released: [], notReleased: ["VN"] }, "VN"), { released: [], notReleased: ["VN"] })
})
