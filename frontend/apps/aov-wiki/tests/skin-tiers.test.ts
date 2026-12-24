import assert from "node:assert/strict"
import { test } from "node:test"
import type { SkinAcquisitionMethod, SkinEntry, SkinGroup } from "../src/lib/skin-api.ts"
import { matchesTier, obtainOptions, obtainWays, skinRankOf, tierForLabel, tierOptions } from "../src/lib/skin-tiers.ts"

function skin(name: string, code?: string, group?: string, method?: SkinAcquisitionMethod): SkinEntry {
  return {
    heroId: "yena",
    heroCode: "yena",
    heroName: "Yena",
    skinKey: name,
    name,
    rarityCode: code,
    badge: code ? { code, name: code, actualLocale: "vi-VN", group } : undefined,
    acquisition: method ? { method } : undefined,
    actualLocale: "vi-VN",
  }
}

const groups: SkinGroup[] = [
  { code: "theme-hop-tac", kind: "THEME", name: "Hợp tác" },
  { code: "theme-thuong-hang", kind: "THEME", name: "Thưởng hạng" },
  { code: "theme-aov-day", kind: "THEME", name: "AOV Day" },
  { code: "theme-zodiac", kind: "THEME", name: "Cung hoàng đạo" },
  { code: "rank-s-plus", kind: "RANK", name: "S+" },
]

test("a label's rank is read from the start of its code, with or without the old prefix", () => {
  assert.equal(skinRankOf("sss-plus-huu-han-vn-1"), "sss-plus")
  assert.equal(skinRankOf("bac-s-plus-mau-01"), "s-plus")
  assert.equal(skinRankOf("ss"), "ss")
  assert.equal(skinRankOf("a-vn-2"), "a")
  assert.equal(skinRankOf("s18-thuong-hang-vn-1"), null)
  assert.equal(skinRankOf("aic-2020-vn-1"), null)
  assert.equal(skinRankOf(undefined), null)
})

test("the tier choices list the ranks in use from the highest, then the themes in use in their set order", () => {
  const skins = [
    skin("A", "s-vn-1"),
    skin("B", "sss-plus-huu-han-vn-1"),
    skin("C", "s18-thuong-hang-vn-1", "theme-thuong-hang"),
    skin("D", "naruto-vn-1", "theme-hop-tac"),
    skin("E", "zodiac-vn-1", "theme-zodiac"),
    skin("F", "s-plus-aov-day-vn-1", "theme-aov-day"),
  ]
  assert.deepEqual(
    tierOptions(skins, groups, "vi-VN").map((option) => option.value),
    ["sss-plus", "s-plus", "s", "thuong-hang", "hop-tac", "aov-day", "zodiac"],
  )
})

test("a label filed under a theme that also names a rank is found under both", () => {
  const day = skin("Day", "s-plus-aov-day-vn-1", "theme-aov-day")
  assert.ok(matchesTier(day, "s-plus"))
  assert.ok(matchesTier(day, "aov-day"))
  assert.ok(!matchesTier(day, "s"))
  assert.ok(!matchesTier(day, "hop-tac"))
  assert.ok(matchesTier(day, ""))
})

test("an old exact-label address becomes its rank, or the theme its label is filed under", () => {
  const skins = [skin("Collab", "jujutsu-kaisen-vn-1", "theme-hop-tac"), skin("Odd", "mystery-vn-1")]
  assert.equal(tierForLabel("s-plus-huu-han-vn-3", skins, groups), "s-plus")
  assert.equal(tierForLabel("jujutsu-kaisen-vn-1", skins, groups), "hop-tac")
  assert.equal(tierForLabel("mystery-vn-1", skins, groups), "")
  assert.equal(tierForLabel("gone-vn-1", skins, groups), "")
})

test("a skin is obtained the way its label and today's shop say, without a vague other way beside a known one", () => {
  assert.deepEqual(obtainWays(skin("Pass", "so-su-menh-vn-1", "theme-so-su-menh", "VOUCHER")), [
    "battle-pass",
    "voucher",
  ])
  assert.deepEqual(obtainWays(skin("Season", "s18-thuong-hang-vn-1", "theme-thuong-hang", "OTHER")), ["rank-reward"])
  assert.deepEqual(obtainWays(skin("Gift", "s-vn-1", undefined, "OTHER")), ["other"])
  assert.deepEqual(obtainWays(skin("Event", "s-vn-1", undefined, "EVENT")), ["event"])
  assert.deepEqual(obtainWays(skin("Unknown", "s-vn-1")), [])
  // A skin this market never got is found by its region, not by a way to get it here.
  assert.deepEqual(obtainWays(skin("Abroad", "s-vn-1", undefined, "NOT_RELEASED")), [])
})

test("the way choices list only the ways some skin has, in the filter's order", () => {
  const skins = [
    skin("A", "s-vn-1", undefined, "NOT_OPEN"),
    skin("B", "s-vn-2", undefined, "VOUCHER"),
    skin("C", "s18-thuong-hang-vn-1", "theme-thuong-hang"),
  ]
  assert.deepEqual(obtainOptions(skins), ["voucher", "rank-reward", "not-open"])
})
