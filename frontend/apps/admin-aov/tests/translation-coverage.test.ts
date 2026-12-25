import assert from "node:assert/strict"
import { test } from "node:test"
import {
  coverageLocales,
  editorLink,
  entryContext,
  fieldLabel,
  ownerNames,
  matchesEntry,
  missingEntries,
  type CoverageEntry,
  type CoverageField,
} from "../src/features/translations/translation-model"

const field = (key: string, written: string[], copied: string[] = []): CoverageField => ({
  key,
  source: `${key} in Vietnamese`,
  written,
  copied,
})
const entry = (overrides: Partial<CoverageEntry> = {}): CoverageEntry => ({
  area: "HERO_PROFILE",
  ownerId: "hero-1",
  ownerCode: "wukong",
  partKey: null,
  name: "Ngộ Không",
  revisionId: "revision-1",
  fields: [field("name", ["vi-VN", "en-US"])],
  ...overrides,
})

const wukong = entry({
  fields: [field("name", ["vi-VN", "en-US"]), field("title", ["vi-VN"], ["en-US"]), field("lore", ["vi-VN"])],
})
const skill = entry({
  area: "HERO_SKILL",
  partKey: "skill-1",
  name: "Cân Đẩu Vân",
  fields: [field("name", ["vi-VN", "th-TH"])],
})
const item = entry({ area: "ITEM", ownerId: "item-1", ownerCode: "kiem-ngan", name: "Kiếm ngắn", revisionId: "r-2" })

test("each entry still missing a language lists the fields it misses, a copy of the Vietnamese among them", () => {
  const missing = (area: Parameters<typeof missingEntries>[1]) =>
    missingEntries([wukong, skill, item], area, "en-US").map(({ entry, fields }) => [
      entry.name,
      fields.map(({ key }) => key),
    ])
  assert.deepEqual(missing(null), [
    ["Ngộ Không", ["title", "lore"]],
    ["Cân Đẩu Vân", ["name"]],
  ])
  assert.deepEqual(missing("ITEM"), [])
})

test("the languages are those Admin offers, then any other the content is written in", () => {
  assert.deepEqual(coverageLocales(["vi-VN", "en-US"], { locales: ["vi-VN", "ko-KR"], entries: [] }), [
    "vi-VN",
    "en-US",
    "ko-KR",
  ])
  assert.deepEqual(coverageLocales(["vi-VN"], undefined), ["vi-VN"])
})

test("each entry opens the editor of its kind in the language it misses", () => {
  assert.equal(editorLink(wukong, "en-US"), "/hero/hero-1/translations?revision=revision-1&locale=en-US")
  assert.equal(editorLink({ ...skill, revisionId: null }, "th-TH"), "/hero/hero-1/translations?locale=th-TH")
  assert.equal(editorLink(item, "zh-TW"), "/items?item=item-1&language=zh-TW")
  assert.equal(editorLink({ ...item, area: "ARCANA" }, "en-US"), "/arcana?item=item-1&language=en-US")
  assert.equal(editorLink({ ...item, area: "ENCHANTMENT" }, "en-US"), "/enchantments?item=item-1&language=en-US")
  assert.equal(editorLink({ ...item, area: "SPELL" }, "en-US"), "/spells?item=item-1&language=en-US")
  assert.equal(
    editorLink(entry({ area: "TERM", ownerCode: "hard-cc" }), "en-US"),
    "/terminology?entry=term%3Ahard-cc&locale=en-US",
  )
  const part = (partKey: string | null) => entry({ area: "GAME_MODE", ownerId: "mode-1", partKey })
  assert.equal(editorLink(part("rules[0]"), "en-US"), "/game-modes/mode-1")
  assert.equal(editorLink(part("auto-chess/units[3]"), "en-US"), "/game-modes/mode-1/auto-chess")
  assert.equal(editorLink(part("map"), "en-US"), "/game-modes/mode-1/map")
})

test("a part of a mode names its mode and the document it stands in", () => {
  const mode = entry({ area: "GAME_MODE", ownerId: "mode-1", ownerCode: "5v5", name: "Đấu thường" })
  const owners = ownerNames([mode, { ...mode, partKey: "rules[0]", name: "Cách thắng" }])
  assert.equal(entryContext(mode, owners), null)
  assert.equal(entryContext({ ...mode, partKey: "rules[0]" }, owners), "Đấu thường")
  assert.equal(entryContext({ ...mode, partKey: "map/objects[2]" }, owners), "Đấu thường, bản đồ")
})

test("a field deep in a part is called by its own name", () => {
  assert.equal(fieldLabel("tiers[1].effect"), "Hiệu ứng")
  assert.equal(fieldLabel("tags[0]"), "Thẻ")
  assert.equal(fieldLabel("name"), "Tên")
})

test("a skill or skin names its hero, a spell its target", () => {
  const owners = ownerNames([wukong, skill])
  assert.equal(entryContext(skill, owners), "Ngộ Không")
  assert.equal(entryContext(entry({ area: "HERO_SKIN", ownerId: "unknown", ownerCode: "airi" }), owners), "airi")
  assert.equal(entryContext(entry({ area: "SPELL", partKey: "valhein" }), owners), "valhein")
  assert.equal(entryContext(item, owners), null)
})

test("a search ignores accents and also finds an entry by whose it is", () => {
  assert.ok(matchesEntry(skill, "can dau"))
  assert.ok(matchesEntry(skill, "ngo khong", "Ngộ Không"))
  assert.ok(matchesEntry(item, "kiem-ngan"))
  assert.ok(!matchesEntry(item, "giap"))
})
