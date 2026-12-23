import assert from "node:assert/strict"
import { test } from "node:test"
import { catalogLanguageName, catalogLanguageWord } from "../src/features/terminology/catalog-languages"

test("a language is named without its country, and in small letters inside a sentence", () => {
  assert.equal(catalogLanguageName("th-TH"), "Tiếng Thái")
  assert.equal(catalogLanguageWord("en-US"), "tiếng Anh")
})
