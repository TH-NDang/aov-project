import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { readUiTextCatalog } from "../server/ui-text-catalog"
import {
  areaProgress,
  coverageLocales,
  editorLink,
  entryContext,
  heroNames,
  matchesEntry,
  missingEntries,
  percent,
  type CoverageEntry,
} from "../src/features/translations/translation-model"
import {
  matchesPhrase,
  uiTextFileLabel,
  uiTextPhrases,
  uiTextSource,
  uiTextSummary,
} from "../src/features/translations/ui-text-model"

const entry = (overrides: Partial<CoverageEntry> = {}): CoverageEntry => ({
  area: "HERO_PROFILE",
  ownerId: "hero-1",
  ownerCode: "wukong",
  partKey: null,
  name: "Ngộ Không",
  revisionId: "revision-1",
  fields: [{ key: "name", written: ["vi-VN", "en-US"], copied: [] }],
  ...overrides,
})

const wukong = entry({
  fields: [
    { key: "name", written: ["vi-VN", "en-US"], copied: [] },
    { key: "title", written: ["vi-VN"], copied: ["en-US"] },
    { key: "lore", written: ["vi-VN"], copied: [] },
  ],
})
const skill = entry({
  area: "HERO_SKILL",
  partKey: "skill-1",
  name: "Cân Đẩu Vân",
  fields: [{ key: "name", written: ["vi-VN", "th-TH"], copied: [] }],
})
const item = entry({ area: "ITEM", ownerId: "item-1", ownerCode: "kiem-ngan", name: "Kiếm ngắn", revisionId: "r-2" })

test("a language's progress counts the fields some language has, and a copied one is not done", () => {
  assert.deepEqual(areaProgress([wukong, skill], null, "en-US"), { done: 1, total: 4 })
  assert.deepEqual(areaProgress([wukong, skill], "HERO_SKILL", "th-TH"), { done: 1, total: 1 })
  assert.equal(percent({ done: 199, total: 200 }), 99, "Rounded down, so 100 means every field")
  assert.equal(percent({ done: 0, total: 0 }), 100, "Nothing to translate is done")
})

test("each entry still missing a language lists the fields it misses, marking those that copy the Vietnamese", () => {
  assert.deepEqual(
    missingEntries([wukong, skill, item], null, "en-US").map(({ entry, fields }) => [entry.name, fields]),
    [
      [
        "Ngộ Không",
        [
          { key: "title", copied: true },
          { key: "lore", copied: false },
        ],
      ],
      ["Cân Đẩu Vân", [{ key: "name", copied: false }]],
    ],
  )
  assert.deepEqual(
    missingEntries([wukong, skill, item], "ITEM", "en-US").map(({ entry }) => entry.name),
    [],
  )
})

test("the languages are those Admin offers, then any other the content is written in", () => {
  assert.deepEqual(coverageLocales(["vi-VN", "en-US"], { locales: ["vi-VN", "ko-KR"], entries: [] }), [
    "vi-VN",
    "en-US",
    "ko-KR",
  ])
  assert.deepEqual(coverageLocales(["vi-VN"], undefined), ["vi-VN"])
})

test("each missing entry opens the editor of its kind in the language it misses", () => {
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
})

test("a skill or skin names its hero, a spell its target, and a search ignores accents", () => {
  const heroes = heroNames([wukong, skill])
  assert.equal(entryContext(skill, heroes), "Ngộ Không")
  assert.equal(entryContext(entry({ area: "HERO_SKIN", ownerId: "unknown", ownerCode: "airi" }), heroes), "airi")
  assert.equal(entryContext(entry({ area: "SPELL", partKey: "valhein" }), heroes), "valhein")
  assert.equal(entryContext(item, heroes), null)
  assert.ok(matchesEntry(skill, "can dau"))
  assert.ok(matchesEntry(item, "kiem-ngan"))
  assert.ok(!matchesEntry(item, "giap"))
})

test("interface phrases read by part, with their English, their file and their line on GitHub", () => {
  const phrases = uiTextPhrases({
    files: ["apps/aov-wiki/src/features/heroes/hero-card.tsx", "packages/ui/src/components/badge.tsx"],
    phrases: [
      ["wiki", 0, 12, "Đóng", "Close"],
      ["wiki", 0, 20, "Mở rộng", null],
      ["shared", 1, 3, "Mới", null],
    ],
  })
  assert.deepEqual(
    uiTextSummary(phrases).map(({ key, done, total }) => [key, done, total]),
    [
      ["wiki", 1, 2],
      ["stream", 0, 0],
      ["shared", 0, 1],
    ],
  )
  assert.equal(
    uiTextSource(phrases[1]!),
    "https://github.com/TH-NDang/aov-project/blob/main/frontend/apps/aov-wiki/src/features/heroes/hero-card.tsx#L20",
  )
  assert.equal(uiTextFileLabel(phrases[2]!.file), "components/badge.tsx")
  assert.ok(matchesPhrase(phrases[1]!, "mo rong"))
  assert.ok(matchesPhrase(phrases[0]!, "close"))
  assert.ok(matchesPhrase(phrases[0]!, "hero-card"))
})

test("the catalog reads each part's sources and leaves out declarations and generated code", () => {
  const root = mkdtempSync(join(tmpdir(), "ui-text-"))
  try {
    const write = (path: string, text: string) => {
      mkdirSync(join(root, path, ".."), { recursive: true })
      writeFileSync(join(root, path), text)
    }
    write("apps/aov-wiki/src/a.tsx", 'export const label = text("Đóng", "Close")\nexport const tip = "Mở"')
    write("apps/aov-wiki/src/generated/api.ts", 'export const generated = "Tự sinh"')
    write("apps/aov-wiki/src/env.d.ts", 'declare const declared: "Khai báo"')
    write("apps/aov-stream/src/b.ts", 'export const word = "Phát"')
    write("packages/ui/src/c.ts", "export const none = 1")

    assert.deepEqual(readUiTextCatalog(root), {
      files: ["apps/aov-wiki/src/a.tsx", "apps/aov-stream/src/b.ts"],
      phrases: [
        ["wiki", 0, 1, "Đóng", "Close"],
        ["wiki", 0, 2, "Mở", null],
        ["stream", 1, 1, "Phát", null],
      ],
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
