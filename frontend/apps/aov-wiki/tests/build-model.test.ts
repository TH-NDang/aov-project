import assert from "node:assert/strict"
import { test } from "node:test"
import {
  buildHref,
  buildPath,
  buildQueryOf,
  legacyBuildTarget,
  readBuildQuery,
  writeBuildSlots,
} from "../src/lib/build-address.ts"
import {
  buildGold,
  nextSlot,
  pastedBuild,
  placeItem,
  readBuildItems,
  readBuildSet,
  sameBuild,
} from "../src/features/warehouse/build/build-model.ts"
import type { PublicBuild } from "../src/lib/hero-api.ts"

const GROUPS: Record<string, string> = { a: "cong", b: "cong", giay: "toc-chay", "giay-2": "toc-chay" }
const known = (code: string) => (code === "gone" ? undefined : { group: GROUPS[code] ?? null })

const recommended: PublicBuild = {
  contentKey: "k",
  positions: [1],
  items: [
    { slot: 2, itemId: "i2", code: "kiem-b" },
    { slot: 1, itemId: "i1", code: "giay" },
    { slot: 3, itemId: "i3", code: "sach-thanh" },
    { slot: 4, itemId: "i3", code: "sach-thanh" },
  ],
  enchantments: [3, 1, 2, 4, 5].map((slot) => ({ slot, enchantmentId: `e${slot}`, code: `ph-${slot}` })),
  arcanaPageId: null,
  arcana: [],
  arcanaPageUse: null,
  spellId: "s",
  spellCode: "toc-bien",
}

test("a build's address keeps the hero in the path and each part in the query", () => {
  assert.equal(buildPath(), "/warehouse/builds")
  assert.equal(
    buildHref("airi", { items: "a,,b", path: "c", set: null, slots: "do*10", spell: "cap-cuu" }),
    "/warehouse/builds/airi?items=a%2C%2Cb&path=c&slots=do*10&spell=cap-cuu",
  )
  assert.deepEqual(readBuildQuery(new URLSearchParams("items=a&spell=&part=arcana")), {
    items: "a",
    path: null,
    set: null,
    slots: null,
    spell: null,
  })
})

test("a recommended build reads as the address keeps it, items by slot and enchantments in order", () => {
  assert.deepEqual(buildQueryOf(recommended), {
    items: "giay,kiem-b,sach-thanh,sach-thanh",
    path: null,
    set: "ph-1,ph-2,ph-3,ph-4,ph-5",
    slots: null,
    spell: "toc-bien",
  })
})

test("six item slots come from the address, an unknown item or a second pair of boots leaving its slot empty", () => {
  assert.deepEqual(readBuildItems("a,,gone,a", known), ["a", null, null, "a", null, null])
  assert.deepEqual(readBuildItems("giay,a,giay-2", known), ["giay", "a", null, null, null, null])
  assert.equal(writeBuildSlots(["a", null, "b", null, null, null]), "a,,b")
  assert.equal(writeBuildSlots([null, null, null, null, null, null]), null)
})

test("an item goes to the slot asked for, and the next slot is the next empty one", () => {
  const { items, slot } = placeItem(["a", null, null, "b", null, null], "c", 1)
  assert.deepEqual(items, ["a", "c", null, "b", null, null])
  assert.equal(slot, 1)
  assert.equal(nextSlot(items, 1), 2)
  assert.equal(nextSlot(["a", "b", "c", "d", null, "f"], 5), 4)
  assert.equal(nextSlot(["a", "b", "c", "d", "e", "f"], 3), 3)
})

test("two builds are the same whatever order the arcana were placed in", () => {
  const base = { items: "a", path: null, set: null, spell: "x" }
  assert.ok(sameBuild({ ...base, slots: "r*10,p*10" }, { ...base, slots: "p*10,r*10" }))
  assert.ok(!sameBuild({ ...base, slots: "r*10" }, { ...base, slots: "r*9" }))
})

test("the five enchantments come from the address, an empty place or an unknown code leaving its own empty", () => {
  const known = (code: string) => "abcde".includes(code)
  assert.deepEqual(readBuildSet("a,b,c,d,e", known), ["a", "b", "c", "d", "e"])
  assert.deepEqual(readBuildSet("a,,zz,d", known), ["a", null, null, "d", null])
  assert.deepEqual(readBuildSet(null, known), [null, null, null, null, null])
})

test("a pasted Build link opens its hero and parts; a link without parts opens nothing", () => {
  assert.deepEqual(pastedBuild("https://athahub.com/vi/kho/build/ngo-khong?items=a,b&spell=x"), {
    hero: "ngo-khong",
    query: { items: "a,b", path: null, set: null, slots: null, spell: "x" },
  })
  assert.deepEqual(pastedBuild("https://athahub.com/vi/kho/ngoc?view=page&slots=do*10")?.query.slots, "do*10")
  assert.equal(pastedBuild("https://athahub.com/vi/kho/build/airi"), null)
  assert.equal(pastedBuild("not a link"), null)
})

test("the old arcana page and enchantment set builders open the Build page with what they held", () => {
  assert.equal(legacyBuildTarget("arcana", "?view=page&slots=do*10"), "/warehouse/builds?slots=do*10&part=arcana")
  assert.equal(legacyBuildTarget("enchantments", "?view=set&set=a,b"), "/warehouse/builds?set=a%2Cb&part=enchantments")
  assert.equal(legacyBuildTarget("enchantments", "?view=set"), "/warehouse/builds?part=enchantments")
  assert.equal(legacyBuildTarget("arcana", "?group=RED"), null)
  assert.equal(legacyBuildTarget("items", "?view=page"), null)
})

test("the build costs each slot's price, a repeated item counted twice", () => {
  const prices: Record<string, number> = { a: 2000, b: 700 }
  assert.equal(
    buildGold(["a", "b", "a", null, null, null], (code) => prices[code]),
    4700,
  )
})
