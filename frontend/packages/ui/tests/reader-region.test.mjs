import assert from "node:assert/strict"
import { test } from "node:test"
import { guessedRegion } from "../src/lib/reader-region.ts"

test("a reader is placed by the browser's languages, then by its clock", () => {
  assert.equal(guessedRegion(["en-US", "th-TH"], "Asia/Ho_Chi_Minh"), "TH")
  assert.equal(guessedRegion(["zh-HK"], "Asia/Taipei"), "HK")
  assert.equal(guessedRegion(["zh-TW", "en"], "UTC"), "TW")
  assert.equal(guessedRegion(["en-US"], "Asia/Jakarta"), "ID")
  assert.equal(guessedRegion(["en-US"], "America/New_York"), null)
})

test("Bangkok's clock counts only on a device that does not run Windows", () => {
  // Windows gives Bangkok's zone to a computer in Vietnam whose region was never set.
  assert.equal(guessedRegion(["en-US"], "Asia/Bangkok"), null)
  assert.equal(guessedRegion(["en-US"], "Asia/Bangkok", { windows: false }), "TH")
  assert.equal(guessedRegion(["vi-VN"], "Asia/Bangkok", { windows: false }), "VN")
})
