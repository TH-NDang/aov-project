import assert from "node:assert/strict"
import { test } from "node:test"
import type { CharacterImageEntry, CharacterImageGroup } from "../src/features/media/api/character-image-api"
import { heroImageRows } from "../src/features/media/model/hero-image-rows"
import { fixtureRevision } from "./fixtures/hero-workspace-data"

const entry = (values: Partial<CharacterImageEntry>): CharacterImageEntry => ({
  ownerType: "HERO",
  skinKey: null,
  name: "Airi",
  assetId: null,
  label: null,
  main: true,
  rarityCode: null,
  ...values,
})
const group = (heroId: string, entries: CharacterImageEntry[]): CharacterImageGroup => ({
  heroId,
  code: heroId,
  name: heroId === "airi" ? "Airi" : "Biron",
  actualLocale: "vi-VN",
  revision: fixtureRevision,
  entries,
})
const skin = (values: Partial<CharacterImageEntry>) =>
  entry({ ownerType: "SKIN", skinKey: "bach-van", name: "Bạch Vân", rarityCode: "ss", ...values })

test("hero rows join head, portrait and cover of each hero in the portrait answer's order", () => {
  const rows = heroImageRows({
    HEAD: [group("biron", [entry({ assetId: "biron-head" })]), group("airi", [entry({ assetId: "airi-head" })])],
    PORTRAIT: [group("airi", [entry({ assetId: "airi-portrait" })]), group("biron", [entry({})])],
    SPLASH: [group("airi", [entry({ assetId: "airi-cover" })]), group("biron", [entry({ assetId: "biron-cover" })])],
  })
  assert.deepEqual(
    rows.map((row) => row.group.heroId),
    ["airi", "biron"],
  )
  assert.deepEqual(
    (["HEAD", "PORTRAIT", "SPLASH"] as const).map((role) => rows[0]!.hero.slots[role]!.main.assetId),
    ["airi-head", "airi-portrait", "airi-cover"],
  )
  assert.equal(rows[0]!.missing, 0)
  assert.equal(rows[1]!.missing, 1, "Biron has no portrait")
})

test("skins keep their portrait and cover with extra images apart, and a skin head is left out", () => {
  const [row] = heroImageRows({
    HEAD: [group("airi", [entry({ assetId: "head" }), skin({ assetId: "old-skin-head" })])],
    PORTRAIT: [
      group("airi", [
        entry({ assetId: "portrait" }),
        entry({ assetId: "portrait-2", label: "airi-2.png", main: false }),
        skin({}),
        skin({ assetId: "skin-portrait-2", main: false }),
      ]),
    ],
    SPLASH: [group("airi", [entry({ assetId: "cover" }), skin({ assetId: "skin-cover" })])],
  })
  assert.equal(row!.skins.length, 1)
  const bachVan = row!.skins[0]!
  assert.deepEqual(Object.keys(bachVan.slots).sort(), ["PORTRAIT", "SPLASH"])
  assert.equal(bachVan.slots.PORTRAIT!.main.assetId, null)
  assert.deepEqual(
    bachVan.slots.PORTRAIT!.extras.map((image) => image.assetId),
    ["skin-portrait-2"],
  )
  assert.equal(bachVan.slots.SPLASH!.main.assetId, "skin-cover")
  assert.equal(bachVan.rarityCode, "ss")
  assert.deepEqual(
    row!.hero.slots.PORTRAIT!.extras.map((image) => image.label),
    ["airi-2.png"],
  )
  assert.equal(row!.missing, 1, "Only the skin portrait is missing")
  assert.equal(row!.extras, 2)
})

test("a hero missing from one role's answer shows that role as an empty main image", () => {
  const [row] = heroImageRows({
    HEAD: [],
    PORTRAIT: [group("airi", [entry({ assetId: "portrait" })])],
    SPLASH: [group("airi", [entry({ assetId: "cover" })])],
  })
  assert.equal(row!.hero.slots.HEAD!.main.assetId, null)
  assert.equal(row!.hero.slots.HEAD!.main.main, true)
  assert.equal(row!.missing, 1)
})
