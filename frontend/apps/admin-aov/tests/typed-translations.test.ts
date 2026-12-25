import assert from "node:assert/strict"
import { test } from "node:test"
import type { RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import type { Content, Revision } from "../src/lib/hero-types"
import { saveTexts, type TextStores } from "../src/features/translations/save-texts"
import {
  byOwner,
  isCopy,
  readyTexts,
  skillsByHero,
  textKey,
  withWritten,
  type TypedText,
} from "../src/features/translations/typed-texts"
import type { CoverageEntry, TranslationArea } from "../src/features/translations/translation-model"
import { catalogOverview } from "./fixtures/catalog-overview"
import { armoryContent, heroSections, modeContent, termSettings } from "../src/features/translations/written-content"

const entry = (area: TranslationArea, fields: Record<string, string>, change: Partial<CoverageEntry> = {}) => ({
  area,
  ownerId: "airi",
  ownerCode: "airi",
  partKey: null,
  name: "Airi",
  revisionId: "airi-1",
  fields: Object.entries(fields).map(([key, source]) => ({ key, source, written: ["vi-VN"], copied: [] as string[] })),
  ...change,
})
const typed = (entry: CoverageEntry, field: string, text: string): TypedText => ({
  entry,
  locale: "en-US",
  field,
  text,
})
const mapOf = (...texts: TypedText[]) =>
  new Map(texts.map((text) => [textKey(text.entry, text.locale, text.field), text]))

const skin = entry("HERO_SKIN", { name: "Bạch Kiemono" }, { partKey: "white", name: "Bạch Kiemono" })
const skill = entry("HERO_SKILL", { name: "Phi tiêu", description: "Ném phi tiêu" }, { partKey: "dart" })
const profile = entry("HERO_PROFILE", { title: "Ninja rồng", strengths: "Cơ động" })
const heroSkills = skillsByHero([skin, skill, profile])

test("a skill is saved with its name and description together", () => {
  const name = typed(skill, "name", "Shuriken")
  assert.deepEqual(readyTexts(mapOf(name), heroSkills), { ready: [], waiting: 1 })

  const both = mapOf(name, typed(skill, "description", "Throws a shuriken"))
  assert.equal(readyTexts(both, heroSkills).ready.length, 2)
})

test("the profile of a hero waits for the skills", () => {
  const title = typed(profile, "title", "Dragon ninja")
  assert.equal(readyTexts(mapOf(title), heroSkills).waiting, 1)

  const all = mapOf(title, typed(skill, "name", "Shuriken"), typed(skill, "description", "Throws a shuriken"))
  assert.equal(readyTexts(all, heroSkills).ready.length, 3)
})

test("Vietnamese left as it is does not count as a translation, a name alike in every language does", () => {
  assert.equal(isCopy("Bạch Kiemono", "Bạch Kiemono"), true)
  assert.equal(isCopy("Airi", "Airi"), false)
  assert.equal(readyTexts(mapOf(typed(skin, "name", "Bạch Kiemono")), heroSkills).waiting, 1)
})

test("a hero gets one version for its skins and skills, and all the terms are one document", () => {
  const term = (code: string) => entry("TERM", { name: code }, { ownerId: code, ownerCode: code })
  const owners = byOwner([
    typed(skin, "name", "White"),
    typed(skill, "name", "Shuriken"),
    typed(term("armor"), "name", "Armor"),
    typed(term("stun"), "name", "Stun"),
    typed(entry("ITEM", { name: "Kiếm" }, { ownerId: "sword" }), "name", "Sword"),
  ])

  assert.deepEqual(
    owners.map(({ area, texts }) => [area, texts.length]),
    [
      ["HERO_SKIN", 2],
      ["TERM", 2],
      ["ITEM", 1],
    ],
  )
})

test("what is saved leaves the list without reading it again", () => {
  const before = { locales: ["vi-VN"], entries: [skin, skill] }
  const after = withWritten(before, [typed(skin, "name", "White")])

  assert.deepEqual(after.locales, ["vi-VN", "en-US"])
  assert.deepEqual(after.entries[0]!.fields[0]!.written, ["vi-VN", "en-US"])
  assert.equal(after.entries[1], skill)
})

const vietnamese = (text: object) => ({ locale: "vi-VN", ...text })
const heroContent = {
  PROFILE: { translations: [vietnamese({ name: "Airi", title: "Ninja rồng", strengths: "Cơ động" })] },
  SKILLS: { skills: [{ skillKey: "dart", translations: [vietnamese({ name: "Phi tiêu", description: "Ném" })] }] },
  SKINS: { skins: [{ skinKey: "white", translations: [vietnamese({ name: "Bạch Kiemono" })] }] },
} as unknown as Content

test("only the sections with a new text change, the notes apart from the profile", () => {
  const { sections, notes } = heroSections(heroContent, [
    typed(skin, "name", " White "),
    typed(profile, "strengths", "Mobile"),
  ])

  assert.deepEqual(
    sections.map(({ section }) => section),
    ["SKINS"],
  )
  const skins = sections[0]!.content as unknown as { skins: { translations: { locale: string; name: string }[] }[] }
  assert.deepEqual(
    skins.skins[0]!.translations.map(({ locale, name }) => [locale, name]),
    [
      ["vi-VN", "Bạch Kiemono"],
      ["en-US", "White"],
    ],
  )
  assert.deepEqual(notes, [{ locale: "en-US", notes: { strengths: "Mobile", weaknesses: null, counterTips: null } }])
})

test("a part that is gone from the version being changed stops the save", () => {
  const gone = { ...skin, partKey: "gone" }
  assert.throws(() => heroSections(heroContent, [typed(gone, "name", "White")]), /không còn/)
})

test("a text for one target of a spell goes into that target", () => {
  const spell = {
    translations: [vietnamese({ name: "Trừng trị" })],
    states: [{ key: "jungle", translations: [vietnamese({ name: "Đi rừng" })] }],
  } as unknown as Parameters<typeof armoryContent>[0]
  const target = entry("SPELL", { name: "Đi rừng" }, { partKey: "jungle" })

  const saved = armoryContent(spell, [typed(target, "name", "Jungle")]) as unknown as {
    translations: unknown[]
    states: { translations: { name: string }[] }[]
  }

  assert.equal(saved.translations.length, 1)
  assert.equal(saved.states[0]!.translations[1]!.name, "Jungle")
})

const glossary: RichTextSettings = {
  schemaVersion: 1,
  autoRecognize: true,
  fallbackLocale: "vi-VN",
  entities: [
    {
      kind: "term",
      id: "armor",
      translations: [{ locale: "vi-VN", name: "Giáp", aliases: ["Giáp vật lý"], description: "Giảm sát thương" }],
    },
  ],
}
const armor = entry("TERM", { name: "Giáp" }, { ownerId: "armor", ownerCode: "armor" })

test("a term new to a language starts without other names", () => {
  const { entities } = termSettings(glossary, [typed(armor, "name", "Armor")])
  assert.deepEqual(entities[0]!.translations[1], { locale: "en-US", name: "Armor", aliases: [], description: "" })
})

/** Hero versions kept in memory, with each write noted in order. */
function heroStore(states: string[], refuse?: string) {
  const calls: string[] = []
  const versions = states.map((state, index) => ({
    id: `airi-${index + 1}`,
    rulesetId: "rules",
    state,
    publishedAt: state === "DRAFT" ? null : `2026-12-0${index + 1}T00:00:00Z`,
    publicationSequence: state === "DRAFT" ? null : index + 1,
    effectiveFromPatchVariantId: null,
  })) as unknown as Revision[]
  const note = (call: string, id: string) => {
    calls.push(`${call} ${id}`)
    if (call === refuse) throw new Error("refused")
    return { id } as Revision
  }
  const heroes = {
    revisions: async () => versions,
    read: async () => ({ content: heroContent }),
    fork: async ({ id }: Revision) => note("fork", id) && ({ id: "draft" } as Revision),
    save: async ({ id }: Revision) => note("save", id),
    saveNotes: async ({ id }: Revision) => note("notes", id),
    publish: async ({ id }: Revision) => note("publish", id),
    discard: async ({ id }: Revision) => note("discard", id),
  }
  return { calls, stores: { heroes } as unknown as TextStores }
}
const owner = byOwner([typed(skin, "name", "White")])[0]!

test("a translation gets a version of its own, made from the one readers see now", async () => {
  const { calls, stores } = heroStore(["SUPERSEDED", "PUBLISHED"])

  assert.equal(await saveTexts(stores, owner, catalogOverview), "published")
  assert.deepEqual(calls, ["fork airi-2", "save draft", "publish draft"])
})

test("a draft someone has open takes the translation and stays a draft", async () => {
  const { calls, stores } = heroStore(["PUBLISHED", "DRAFT"])

  assert.equal(await saveTexts(stores, owner, catalogOverview), "draft")
  assert.deepEqual(calls, ["save airi-2"])
})

test("a save that fails leaves no draft of its own behind", async () => {
  const { calls, stores } = heroStore(["PUBLISHED"], "publish")

  await assert.rejects(saveTexts(stores, owner, catalogOverview), /refused/)
  assert.deepEqual(calls, ["fork airi-1", "save draft", "publish draft", "discard draft"])
})

const rule = entry(
  "GAME_MODE",
  { title: "Cách thắng", body: "- Phá nhà chính" },
  { ownerId: "mode-1", partKey: "rules[0]" },
)
const inMap = entry("GAME_MODE", { name: "Trụ ngoài" }, { ownerId: "mode-1", partKey: "map/objects[0]" })
const mode = (state: string, change: object = {}) => ({
  revision: { id: "mode-1-a", state, version: 3 },
  content: { name: "Đấu thường", rules: [{ title: "Cách thắng", body: "- Phá nhà chính" }], ...change },
})

test("a text of a mode is saved without the others of its part, a mode and its map apart", () => {
  const title = typed(rule, "title", "How to win")

  assert.equal(readyTexts(mapOf(title), heroSkills).ready.length, 1)
  assert.equal(
    byOwner([title, typed(rule, "body", "- Destroy the base"), typed(inMap, "name", "Outer tower")]).length,
    2,
  )
})

test("a translation of a mode stands under its Vietnamese text beside those it has", () => {
  const before = { rules: [{ title: "Cách thắng" }], translations: { "Cách thắng": { "th-TH": "วิธีชนะ" } } }

  assert.deepEqual(modeContent(before, [typed(rule, "title", " How to win ")]).translations, {
    "Cách thắng": { "th-TH": "วิธีชนะ", "en-US": "How to win" },
  })
  assert.throws(() => modeContent({ ...before, rules: [] }, [typed(rule, "title", "How to win")]), /không còn/)
})

test("a mode gets a version for its translation, and an open draft of it stays a draft", async () => {
  const calls: string[] = []
  const call = (name: string) => async (id: string) => {
    calls.push(`${name} ${id}`)
    return { revision: { id: "draft", version: 1 } }
  }
  const revisions = {
    createDraft: call("draft"),
    update: call("update"),
    publish: call("publish"),
    discard: call("discard"),
  }
  const storesOf = (state: string) =>
    ({ modes: { current: async () => mode(state), modeRevisions: () => revisions } }) as unknown as TextStores
  const texts = byOwner([typed(rule, "title", "How to win")])[0]!

  assert.equal(await saveTexts(storesOf("PUBLISHED"), texts, catalogOverview), "published")
  assert.deepEqual(calls, ["draft Thêm bản dịch", "update draft", "publish draft"])
  calls.length = 0
  assert.equal(await saveTexts(storesOf("DRAFT"), texts, catalogOverview), "draft")
  assert.deepEqual(calls, ["update mode-1-a"])
})
