import assert from "node:assert/strict"
import { test } from "node:test"
import { groupSkins, skinShelves } from "../src/lib/skin-groups.ts"
import type { SkinEntry } from "../src/lib/skin-api.ts"

function skin(heroCode: string, name: string, rarityCode?: string): SkinEntry {
  return { heroId: heroCode, heroCode, heroName: heroCode, skinKey: name, name, rarityCode, actualLocale: "vi-VN" }
}

test("a hero appears once even when its skins arrive on different pages; explicit ranks precede themes", () => {
  const skins = [
    skin("Yena", "SS", "ss-vn-1"),
    skin("Airi", "Classic"),
    skin("Yena", "Z", "sss-plus-huu-han-vn-1"),
    skin("Yena", "AIC", "aic-2020-vn-1"),
    skin("Yena", "Season", "s18-thuong-hang-vn-1"),
    skin("Yena", "Limited", "bac-s-plus-mau-01"),
  ]
  const rows = groupSkins(skins, "most", "tier", "vi-VN")
  assert.deepEqual(
    rows.map((row) => row[0].heroCode),
    ["Yena", "Airi"],
  )
  assert.deepEqual(
    rows[0].map((entry) => entry.name),
    ["Z", "SS", "Limited", "AIC", "Season"],
  )
  assert.equal(skins[0].name, "SS")
})

test("hero and skin sorts are independent; filtered counts and ties use the displayed rows", () => {
  const skins = [skin("Yena", "B", "sss-vn-1"), skin("Yena", "A", "a-vn-1"), skin("Aya", "C"), skin("Airi", "D")]
  const fewest = groupSkins(skins, "fewest", "name", "vi-VN")
  assert.deepEqual(
    fewest.map((row) => row[0].heroCode),
    ["Airi", "Aya", "Yena"],
  )
  assert.deepEqual(
    fewest[2].map((entry) => entry.name),
    ["A", "B"],
  )
  assert.deepEqual(
    groupSkins(skins, "name", "tier", "vi-VN")[2].map((entry) => entry.name),
    ["B", "A"],
  )
  assert.deepEqual(
    groupSkins(skins.slice(1), "most", "tier", "vi-VN").map((row) => row[0].heroCode),
    ["Airi", "Aya", "Yena"],
  )
})

test("the tier sort goes from the finest rank down, themes at their estimated rank; shelves cut the runs", () => {
  const themed = (name: string, code: string, group?: string, label = code): SkinEntry => ({
    ...skin("Aoi", name, code),
    badge: { code, name: label, actualLocale: "vi-VN", group },
  })
  const skins = [
    themed("Reward", "s18-thuong-hang-vn-1", "theme-thuong-hang", "S18 Thưởng hạng"),
    themed("Mikasa", "attack-on-titan-vn-1", "theme-hop-tac", "Attack On Titan"),
    themed("Plain A", "a-huu-han-vn-2", undefined, "A Hữu hạn"),
    themed("Pass", "so-su-menh-65-vn-1", "theme-so-su-menh", "Sổ sứ mệnh 65"),
    themed("Champion", "fmvp-vn-1", "theme-giai-dau", "Fmvp"),
    themed("Gold", "aog-vn-2", "theme-giai-dau", "AOG"),
    themed("Ocean", "s-plus-huu-han-vn-3", undefined, "S+ Hữu hạn"),
    themed("Festival", "s-plus-aov-day-2025-vn-1", "theme-aov-day", "S+ AOV Day 2025"),
    themed("Later", "new-theme-vn-1", "theme-new", "New"),
    themed("Unfiled", "mystery-vn-1", undefined, "Mystery"),
  ]
  const [row] = groupSkins(skins, "most", "tier", "vi-VN")
  assert.deepEqual(
    row.map((entry) => entry.name),
    ["Mikasa", "Festival", "Ocean", "Gold", "Champion", "Pass", "Plain A", "Reward", "Later", "Unfiled"],
  )
  assert.deepEqual(
    skinShelves(row).map((shelf) => [shelf.rank ?? "none", shelf.skins.length]),
    [
      ["ss", 1],
      ["s-plus", 5],
      ["a", 2],
      ["none", 2],
    ],
  )
})
