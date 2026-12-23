import assert from "node:assert/strict"
import { test } from "node:test"
import type { EntityReference, RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import {
  entryProblem,
  glossaryGroups,
  ownEntry,
  parseAliases,
  withEdits,
  withHeroAliases,
  withText,
} from "../src/features/terminology/glossary-model"

const text = (name: string, change = {}) => ({ locale: "vi-VN", name, aliases: [], description: "", ...change })
const entity = (kind: EntityReference["kind"], id: string, name: string, change = {}): EntityReference => ({
  kind,
  id,
  translations: [text(name, change)],
})
const armor = entity("term", "armor", "Giáp", { aliases: ["Giáp vật lý"] })
const stun = entity("term", "stun", "Choáng")
const airi = entity("hero", "airi", "Airi")
const settings = (...entities: EntityReference[]): RichTextSettings => ({
  schemaVersion: 1,
  autoRecognize: true,
  fallbackLocale: "vi-VN",
  entities,
})
const names = (groups: ReturnType<typeof glossaryGroups>) =>
  groups.map(({ label, rows }) => [label, ...rows.map((row) => row.translations[0]!.name)])
const groups = (entities: EntityReference[], own: string[] = [], query = "") =>
  names(glossaryGroups(entities, new Set(own), query, "vi-VN", "vi-VN"))

test("an edit keeps the place of its entry, a new one goes last and a removed one leaves", () => {
  const renamed = entity("term", "armor", "Giáp mới")
  const added = entity("term", "slow", "Làm chậm")

  const { entities } = withEdits(
    settings(armor, stun),
    new Map([
      ["term:slow", added],
      ["term:armor", renamed],
      ["term:stun", null],
    ]),
  )

  assert.deepEqual(entities, [renamed, added])
})

test("a language with nothing left written is taken out, but never the last one", () => {
  const english = withText(armor, "en-US", { name: "Armor" })
  assert.deepEqual(english.translations[1], { locale: "en-US", name: "Armor", aliases: [], description: "" })
  assert.deepEqual(withText(english, "en-us", { name: "" }), armor)
  assert.equal(withText(stun, "vi-VN", { name: "" }).translations.length, 1)
})

test("a text without a name says which language lacks it", () => {
  assert.equal(entryProblem(armor), undefined)
  assert.deepEqual(entryProblem(withText(armor, "en-US", { description: "Reduces damage" })), {
    locale: "en-US",
    message: "Cần có tên tiếng Anh.",
  })
})

test("other names are one to a line, each once", () => {
  assert.deepEqual(parseAliases("Giáp VL\n\n giáp vl \nGiáp vật lý\n"), ["Giáp VL", "Giáp vật lý"])
})

test("a hero keeps only its other names, and nothing once the last one is taken away", () => {
  const named = withHeroAliases(settings(), airi, "vi-VN", ["Ninja"])
  assert.deepEqual(named?.translations[0]!.aliases, ["Ninja"])
  assert.equal(withHeroAliases(settings(named!), airi, "vi-VN", []), null)
})

test("the look of a hero is kept without a copy of the names its page gives it", () => {
  const known = entity("hero", "airi", "Airi", { aliases: ["Ninja"] })
  assert.deepEqual(ownEntry(known, undefined).translations[0]!.aliases, [])
  assert.equal(ownEntry(armor, undefined), armor)
})

test("the list holds the terms by name, then the heroes and items with settings of their own", () => {
  const kept = { ...entity("term", "word", "Từ dịch"), inGlossary: false }
  const sword = entity("item", "sword", "Kiếm")

  assert.deepEqual(groups([armor, stun, kept, airi, sword], ["hero:airi", "term:armor"]), [
    ["Trên Wiki", "Choáng", "Giáp"],
    ["Chỉ dùng khi dịch", "Từ dịch"],
    ["Tướng, trang bị đã chỉnh", "Airi"],
  ])
})

test("a search finds every hero and item too, also by another name and without accents", () => {
  const shield = entity("item", "shield", "Giáp gỗ")

  assert.deepEqual(groups([shield, airi, armor, stun], [], "giap"), [
    ["Thuật ngữ", "Giáp"],
    ["Trang bị", "Giáp gỗ"],
  ])
  assert.deepEqual(groups([armor, stun], [], "giap vat ly"), [["Thuật ngữ", "Giáp"]])
})

test("a term just added waits at the top until it has a name", () => {
  assert.deepEqual(groups([armor, entity("term", "new", ""), stun]), [["Trên Wiki", "", "Choáng", "Giáp"]])
})
