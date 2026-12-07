import assert from "node:assert/strict"
import { test } from "node:test"
import type { SkinEntry } from "../src/lib/skin-api.ts"
import {
  heroesByName,
  letterOf,
  revealedSections,
  sectionKeys,
  sectionStarts,
  skinsByName,
  skinsByTier,
} from "../src/lib/skin-sections.ts"

function skin(heroName: string, name: string, code?: string, group?: string): SkinEntry {
  return {
    heroId: heroName,
    heroCode: heroName.toLowerCase(),
    heroName,
    skinKey: `${heroName}-${name}`,
    name,
    rarityCode: code,
    badge: code ? { code, name: code, actualLocale: "vi-VN", group } : undefined,
    actualLocale: "vi-VN",
  }
}

const sectionsOf = <Item>(sections: { key: string; items: Item[] }[], name: (item: Item) => string) =>
  sections.map((section) => [section.key, section.items.map(name)])

test("a name is filed under its first letter without marks, Đ apart and anything else under #", () => {
  assert.deepEqual(
    ["Ảo ảnh", "ác quỷ", "Đặc nhiệm", "đêm", "Dạ hội", "Ưng", " Zill", "7 Viên", "「Kiếm」"].map(letterOf),
    ["A", "A", "Đ", "Đ", "D", "U", "Z", "#", "#"],
  )
})

test("every skin A–Z by its name in sections of one letter, Đ after D and # last", () => {
  const skins = [
    skin("Yena", "Đặc nhiệm"),
    skin("Airi", "Ảo ảnh"),
    skin("Butterfly", "Dạ hội"),
    skin("Aoi", "7 Viên ngọc"),
    skin("Zuka", "ác quỷ"),
    skin("Airi", "Dạ hội"),
  ]
  assert.deepEqual(
    sectionsOf(skinsByName(skins, "vi-VN"), (entry) => `${entry.name}/${entry.heroName}`),
    [
      ["A", ["ác quỷ/Zuka", "Ảo ảnh/Airi"]],
      ["D", ["Dạ hội/Airi", "Dạ hội/Butterfly"]],
      ["Đ", ["Đặc nhiệm/Yena"]],
      ["#", ["7 Viên ngọc/Aoi"]],
    ],
  )
})

test("every skin from the finest rank down, themes counted at their estimate, skins of no rank last", () => {
  const skins = [
    skin("Yena", "Plain A", "a-huu-han-vn-1"),
    skin("Airi", "Unfiled", "mystery-vn-1"),
    skin("Aoi", "Mikasa", "attack-on-titan-vn-1", "theme-hop-tac"),
    skin("Butterfly", "Legend", "sss-vn-1"),
    skin("Airi", "Pass", "so-su-menh-65-vn-1", "theme-so-su-menh"),
    skin("Airi", "Ocean", "s-plus-huu-han-vn-3"),
    skin("Zuka", "Classic"),
  ]
  const sections = skinsByTier(skins, "vi-VN")
  assert.deepEqual(
    sections.map((section) => [section.key, section.rank, section.items.map((entry) => entry.name)]),
    [
      ["sss", "sss", ["Legend"]],
      ["ss", "ss", ["Mikasa"]],
      ["s-plus", "s-plus", ["Ocean", "Pass"]],
      ["a", "a", ["Plain A"]],
      ["none", null, ["Unfiled", "Classic"]],
    ],
  )
})

test("heroes A–Z under their letters, each keeping its skins in the order given", () => {
  const groups = [
    [skin("Điêu Thuyền", "B"), skin("Điêu Thuyền", "A")],
    [skin("Airi", "X")],
    [skin("Dextra", "Y")],
    [skin("Aoi", "Z")],
  ]
  const sections = heroesByName(groups, "vi-VN")
  assert.deepEqual(
    sectionsOf(sections, (group) => group[0].heroName),
    [
      ["A", ["Airi", "Aoi"]],
      ["D", ["Dextra"]],
      ["Đ", ["Điêu Thuyền"]],
    ],
  )
  assert.deepEqual(
    sections[2].items[0].map((entry) => entry.name),
    ["B", "A"],
  )
})

test("a jump knows where each section starts, and a part of the list keeps whole sections before its cut", () => {
  const sections = skinsByName(
    ["Ánh", "Ảo", "Bão", "Cát", "Cửu", "Cực"].map((name) => skin("Airi", name)),
    "vi-VN",
  )
  assert.deepEqual(
    [...sectionStarts(sections)],
    [
      ["A", 0],
      ["B", 2],
      ["C", 3],
    ],
  )
  assert.deepEqual(
    sectionsOf(revealedSections(sections, 4), (entry) => entry.name),
    [
      ["A", ["Ánh", "Ảo"]],
      ["B", ["Bão"]],
      ["C", ["Cát"]],
    ],
  )
  assert.deepEqual(revealedSections(sections, 0), [])
})

test("the strip offers every letter in the name views and every rank then no rank in the tier view", () => {
  assert.equal(sectionKeys("name").length, 28)
  assert.deepEqual(sectionKeys("name").slice(3, 6), ["D", "Đ", "E"])
  assert.deepEqual(sectionKeys("tier"), ["sss-plus", "sss", "ss-plus", "ss", "s-plus", "s", "a", "none"])
})
