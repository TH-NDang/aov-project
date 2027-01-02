import assert from "node:assert/strict"
import { test } from "node:test"
import {
  deviceLocale,
  deviceMarket,
  deviceOwnLocale,
  unclearRegion,
  type ReaderDevice,
} from "../src/lib/reader-home.ts"

const device = (languages: string[], timeZone: string, windows = false): ReaderDevice => ({
  languages,
  timeZone,
  windows,
})

test("a reader in a market of the game reads in its language, whatever language their phone is in", () => {
  assert.equal(deviceLocale(device(["en-US"], "Asia/Jakarta")), "id-ID")
  assert.equal(deviceLocale(device(["en-US"], "Asia/Taipei")), "zh-TW")
  assert.equal(deviceLocale(device(["en-US"], "Asia/Ho_Chi_Minh")), "vi-VN")
  assert.equal(deviceLocale(device(["en-US"], "Asia/Bangkok")), "th-TH")
  assert.equal(deviceLocale(device(["vi-VN", "en"], "Europe/Berlin")), "vi-VN")
})

test("Hong Kong and Macao play on Taiwan's market", () => {
  assert.equal(deviceMarket(device(["zh-HK"], "Asia/Hong_Kong")), "TW")
  assert.equal(deviceMarket(device(["en"], "Asia/Macau")), "TW")
  assert.equal(deviceLocale(device(["zh-HK"], "Asia/Hong_Kong")), "zh-TW")
})

test("a reader elsewhere gets the first of their languages the Wiki has, else English", () => {
  assert.equal(deviceLocale(device(["ja-JP", "zh-CN"], "Asia/Tokyo")), "zh-TW")
  assert.equal(deviceLocale(device(["de-DE", "en"], "Europe/Berlin")), "en-US")
  assert.equal(deviceLocale(device(["ko-KR"], "Asia/Seoul")), "en-US")
  assert.equal(deviceMarket(device(["de-DE", "en"], "Europe/Berlin")), null)
})

test("an English Windows on the clock three markets share is placed by its network address", () => {
  const placed = (place?: string) => ({ ...device(["en-US"], "Asia/Bangkok", true), place })
  assert.equal(unclearRegion(placed()), true)
  assert.equal(deviceLocale(placed("VN")), "vi-VN")
  assert.equal(deviceLocale(placed("TH")), "th-TH")
  assert.equal(deviceLocale(placed("ID")), "id-ID")
  assert.equal(deviceMarket(placed("ID")), "ID")
})

test("a device that tells its region is not asked for its address, and does not follow it", () => {
  const clear = [
    device(["vi-VN", "en"], "Asia/Bangkok", true),
    device(["en-US"], "Asia/Jakarta", true),
    device(["en-US"], "Asia/Bangkok"),
    device(["en-US"], "America/New_York", true),
  ]
  for (const one of clear) assert.equal(unclearRegion(one), false)
  assert.equal(deviceLocale({ ...device(["vi-VN"], "Europe/Berlin", true), place: "ID" }), "vi-VN")
})

test("an English Windows on that clock tells nothing while its address is not known", () => {
  assert.equal(deviceLocale(device(["en-US"], "Asia/Bangkok", true)), undefined)
  assert.equal(deviceMarket(device(["en-US"], "Asia/Bangkok", true)), null)
  assert.equal(deviceLocale(device(["en-US", "vi"], "Asia/Bangkok", true)), "vi-VN")
})

test("the language a device is set to is known apart from the market's", () => {
  assert.equal(deviceOwnLocale(device(["en-GB", "vi"], "Asia/Ho_Chi_Minh")), "en-US")
  assert.equal(deviceOwnLocale(device(["ja-JP"], "Asia/Tokyo")), undefined)
})
