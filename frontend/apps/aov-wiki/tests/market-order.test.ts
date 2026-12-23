import assert from "node:assert/strict"
import { test } from "node:test"
import { inMarketOrder } from "../src/lib/market-order.ts"

const entries = ["ID", "SG", "TW", "VN", "TH"].map((regionCode) => ({ regionCode }))
const codes = (home?: string | null) => inMarketOrder(entries, home).map((entry) => entry.regionCode)

test("markets stand in one order everywhere, an unknown one last", () => {
  assert.deepEqual(codes(), ["VN", "TH", "TW", "ID", "SG"])
  assert.deepEqual(codes(null), ["VN", "TH", "TW", "ID", "SG"])
})

test("the reader's own market comes first", () => {
  assert.deepEqual(codes("TW"), ["TW", "VN", "TH", "ID", "SG"])
  assert.deepEqual(codes("SG"), ["SG", "VN", "TH", "TW", "ID"])
})
