import assert from "node:assert/strict"
import test from "node:test"

import { localeText, marketName, wordsIn } from "../src/lib/locale-text.ts"
import { hasPhrases, registerPhrases, watchMissingPhrases } from "../src/lib/phrasebook.ts"

test("a language without a book, and a phrase its book lacks, reads English", () => {
  assert.equal(localeText("de-DE")("Đóng", "Close"), "Close")
  registerPhrases("x-one", { Open: "OPEN" })
  assert.equal(hasPhrases("x-one"), true)
  assert.equal(localeText("x-one")("Đóng", "Close"), "Close")
  assert.equal(localeText("x-one")("Mở", "Open"), "OPEN")
})

test("a phrase with values keeps them, in the order its own words want", () => {
  registerPhrases("x-two", {
    "{0} of {1} heroes": "{1}中的{0}",
    "{0} heroes": "{0}名英雄",
    "Released in {0}": "於{0}推出",
    Taiwan: "台灣",
  })
  const text = localeText("x-two")
  assert.equal(text("3 trong 128 tướng", "3 of 128 heroes"), "128中的3")
  assert.equal(text("128 tướng", "128 heroes"), "128名英雄")
  // A value that is a phrase itself is translated too.
  assert.equal(text("Ra mắt ở Đài Loan", "Released in Taiwan"), "於台灣推出")
  assert.equal(marketName("TW", "x-two"), "台灣")
  assert.equal(wordsIn("x-two", ["Tướng", "Hero"]), "Hero")
})

test("an English phrase with two meanings is told apart by its Vietnamese", () => {
  registerPhrases("x-three", { Level: "等級", "Level@@Cấp chiêu": "技能等級" })
  assert.equal(localeText("x-three")("Cấp", "Level"), "等級")
  assert.equal(localeText("x-three")("Cấp chiêu", "Level"), "技能等級")
})

test("a phrase the book lacks is reported once per call, with both its languages", (t) => {
  registerPhrases("x-four", { Open: "OPEN" })
  const missing = []
  watchMissingPhrases((...phrase) => missing.push(phrase))
  t.after(() => watchMissingPhrases(undefined))
  localeText("x-four")("Đóng", "Close")
  localeText("x-four")("Mở", "Open")
  assert.deepEqual(missing, [["x-four", "Đóng", "Close"]])
})
