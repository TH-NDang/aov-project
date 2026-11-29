import assert from "node:assert/strict"
import { test } from "node:test"
import type { BuildStep, ItemCategory, Reference, ShopPlace } from "@aov/community-contracts"
import { itemIndex } from "../src/features/esports/model/build"
import { OTHER_TAB, shopGroups, shopTabs, startTab } from "../src/features/esports/model/item-shop"

const at = (category: string, row: number | null, column: number | null, variant?: string): ShopPlace => ({
  category,
  row,
  column,
  ...(variant ? { variant } : {}),
})
const reference = (id: string, tier: number, shop?: ShopPlace): Reference => ({ id, code: id, name: id, tier, shop })
const CATEGORIES: ItemCategory[] = [
  { code: "cong", name: "Công" },
  { code: "phep", name: "Phép" },
  { code: "thu", name: "Thủ" },
  { code: "di-rung", name: "Đi rừng" },
  { code: "phu-tro", name: "Phụ trợ" },
]
const ITEMS = [
  reference("dagger", 1, at("cong", 1, 0)),
  reference("sword", 2, at("cong", 0, 1)),
  reference("fang", 3, at("cong", 7, 2)),
  reference("bow", 3, at("cong", 10, 1)),
  reference("spear", 3, at("cong", 0, 2)),
  reference("orb", 3, at("phep", 2, 2)),
  reference("plate", 3, at("thu", 3, 2)),
  reference("machete", 2, at("di-rung", 0, 1)),
  reference("fire-shield", 3, at("phu-tro", 0, 2, "fire")),
  reference("earth-eye", 3, at("phu-tro", 1, 2, "earth")),
  reference("earth-shield", 3, at("phu-tro", 0, 2, "earth")),
  reference("new", 3),
]
const index = itemIndex(ITEMS)
const step = (id: string): BuildStep => ({ item: { id, name: id }, from: [], role: "CORE", atSeconds: null })

test("the tabs are the groups that hold an item a build may name, then the items of no group", () => {
  const tabs = shopTabs(index, CATEGORIES)
  assert.deepEqual(
    tabs.map((tab) => tab.code),
    ["cong", "phep", "thu", "di-rung", "phu-tro", OTHER_TAB],
  )
  assert.equal(tabs.at(-1)!.name, "Khác")
  assert.deepEqual(shopTabs(index, []), [], "a catalog without groups is one list")
  assert.deepEqual(shopTabs(itemIndex([reference("dagger", 1, at("cong", 1, 0))]), CATEGORIES), [])
})

test("a tab lists its finished items first, each tier in the order of the game's shop", () => {
  const tabs = shopTabs(index, CATEGORIES)
  assert.deepEqual(
    shopGroups(index, tabs, "cong").map((group) => [group.tier, group.items.map((item) => item.id)]),
    [
      [3, ["spear", "fang", "bow"]],
      [2, ["sword"]],
    ],
  )
  assert.deepEqual(
    shopGroups(index, tabs, "phu-tro")[0]!.items.map((item) => item.id),
    ["earth-shield", "earth-eye", "fire-shield"],
    "the support items of one element stand together",
  )
  assert.deepEqual(
    shopGroups(index, tabs, OTHER_TAB)[0]!.items.map((item) => item.id),
    ["new"],
  )
})

test("the catalogue opens on the group most recorded items come from, else on the group of the lane", () => {
  const tabs = shopTabs(index, CATEGORIES)
  assert.equal(startTab(tabs, [], "JUNGLE", index), "di-rung")
  assert.equal(startTab(tabs, [], "SUPPORT", index), "phu-tro")
  assert.equal(startTab(tabs, [], "MID", index), "phep")
  assert.equal(startTab(tabs, [], "TOP", index), "cong")
  assert.equal(startTab(tabs, [step("machete"), step("plate")], "JUNGLE", index), "thu", "jungle items come along")
  assert.equal(startTab(tabs, [step("orb"), step("fang"), step("bow")], "MID", index), "cong")
  assert.equal(startTab(tabs, [step("orb"), step("fang")], "MID", index), "cong", "the latest one wins a tie")
  assert.equal(startTab(shopTabs(index, CATEGORIES.slice(2)), [], "TOP", index), "thu", "a group not held is skipped")
})
