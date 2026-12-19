import assert from "node:assert/strict"
import { test } from "node:test"
import { formerLogoPeriod, partialDateText, sourceSite } from "../src/lib/former-logos.ts"

const vi = (vi: string) => vi
const en = (_vi: string, en: string) => en

test("a date is as exact as its source: a year, a month or a day", () => {
  assert.equal(partialDateText("2018", "vi-VN"), "2018")
  assert.equal(partialDateText("2018-10", "vi-VN"), "10/2018")
  assert.equal(partialDateText("2018-10-03", "vi-VN"), "3/10/2018")
  assert.equal(partialDateText("2018-10", "en-US"), "Oct 2018")
  assert.equal(partialDateText("2018-10-03", "en-US"), "Oct 3, 2018")
})

test("a logo used until a day reads as until then, and one with both ends as a span", () => {
  assert.equal(formerLogoPeriod({ usedUntil: "2018-10-03" }, vi, "vi-VN"), "Đến 3/10/2018")
  assert.equal(formerLogoPeriod({ usedUntil: "2018-10-03" }, en, "en-US"), "Until Oct 3, 2018")
  assert.equal(formerLogoPeriod({ usedFrom: "2020", usedUntil: "2022" }, en, "en-US"), "2020 – 2022")
  assert.equal(formerLogoPeriod({ usedFrom: "2017", usedUntil: "2017" }, vi, "vi-VN"), "2017")
  assert.equal(formerLogoPeriod({ usedFrom: "2023" }, vi, "vi-VN"), "Từ 2023")
})

test("a logo whose source gives no dates has no period", () => {
  assert.equal(formerLogoPeriod({}, vi, "vi-VN"), null)
  assert.equal(formerLogoPeriod({ usedFrom: null, usedUntil: null }, en, "en-US"), null)
})

test("a source link is named by its site", () => {
  assert.equal(sourceSite("https://liquipedia.net/arenaofvalor/File:Bacon.png"), "liquipedia.net")
  assert.equal(sourceSite("https://www.example.com/a"), "example.com")
  assert.equal(sourceSite("not a link"), null)
  assert.equal(sourceSite(null), null)
})
