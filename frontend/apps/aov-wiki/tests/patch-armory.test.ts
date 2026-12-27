import assert from "node:assert/strict"
import test from "node:test"
import { armoryKind, armoryKinds, armoryTiers, keepsArmoryEntry, tierRows, zoneRows } from "../src/lib/patch-armory.ts"

const ORDER = ["cong", "phep", "thu"]
const entries = [
  { name: "Khiên gai", kind: "ADDED", category: "thu" },
  { name: "Huy hiệu ánh sáng", kind: "RELEASE", category: null },
  { name: "Huyết trượng", kind: "BUFF", category: "phep" },
  { name: "Chùy cổ", kind: "BUFF", category: "cong" },
  { name: "Giày", kind: null, category: "toc-chay-cu" },
  { name: "Bùa sức mạnh", kind: "REMOVED", category: "cong" },
]
const names = (held: readonly { name: string }[]) => held.map((entry) => entry.name)

test("entries part by kind of change in the order of the patch, all that is new together", () => {
  assert.deepEqual(
    armoryKinds(entries).map(({ kind, entries: held }) => [kind, names(held)]),
    [
      ["ADDED", ["Khiên gai", "Huy hiệu ánh sáng"]],
      ["BUFF", ["Huyết trượng", "Chùy cổ"]],
      ["UPDATED", ["Giày"]],
      ["REMOVED", ["Bùa sức mạnh"]],
    ],
  )
  assert.equal(armoryKind({}), "UPDATED")
})

test("a filter keeps one kind of change, or one group whatever the patch did to it", () => {
  const kept = (filter: Parameters<typeof keepsArmoryEntry>[0]) =>
    names(entries.filter((entry) => keepsArmoryEntry(filter, entry, ORDER)))
  assert.deepEqual(kept({ kind: "ADDED" }), ["Khiên gai", "Huy hiệu ánh sáng"])
  assert.deepEqual(kept({ category: "cong" }), ["Chùy cổ", "Bùa sức mạnh"])
  assert.deepEqual(kept({ category: null }), ["Huy hiệu ánh sáng", "Giày"])
  assert.equal(kept(null).length, entries.length)
})

test("small zones stand two by two, the buffs always beside the nerfs, and a large one alone", () => {
  const rows = (...zones: [kind: string, count: number][]) =>
    zoneRows(
      zones.map(([kind, count]) => ({ kind, count })),
      ({ count }) => count > 8,
    ).map((row) => row.map(({ kind }) => kind))
  assert.deepEqual(rows(["ADDED", 2], ["REWORK", 1], ["BUFF", 5], ["NERF", 6], ["BALANCE", 2]), [
    ["ADDED", "REWORK"],
    ["BUFF", "NERF"],
    ["BALANCE"],
  ])
  assert.deepEqual(rows(["ADDED", 2], ["BUFF", 5], ["NERF", 5], ["BALANCE", 1], ["REMOVED", 3]), [
    ["ADDED"],
    ["BUFF", "NERF"],
    ["BALANCE", "REMOVED"],
  ])
  assert.deepEqual(rows(["REWORK", 1], ["BUFF", 3], ["BALANCE", 40], ["REMOVED", 3]), [
    ["REWORK", "BUFF"],
    ["BALANCE"],
    ["REMOVED"],
  ])
  assert.deepEqual(rows(["REWORK", 1], ["BUFF", 3], ["NERF", 12]), [["REWORK", "BUFF"], ["NERF"]])
})

test("tiers run from high to low, and are not named where every entry is of one", () => {
  assert.deepEqual(armoryTiers([{ tier: 1 }, { tier: 3 }, { tier: 1 }, { tier: null }]), [3, 1, 0])
  assert.deepEqual(armoryTiers([{ tier: 2 }, { tier: 2 }]), [])
})

test("a tier stands on one row in every group, and a group knows what it leaves out", () => {
  const rows = (...tiers: number[]) =>
    tierRows(
      tiers.map((tier) => ({ tier })),
      [3, 2, 1],
    ).map(({ tier, row, next, late, entries: held }) => [tier, held.length, row, next, late])
  assert.deepEqual(rows(3, 3, 2, 1), [
    [3, 2, 2, 3, false],
    [2, 1, 3, 4, false],
    [1, 1, 4, 5, false],
  ])
  // Nothing of the second tier: the first one's line runs on to the third.
  assert.deepEqual(rows(3, 1), [
    [3, 1, 2, 4, false],
    [1, 1, 4, 5, false],
  ])
  assert.deepEqual(rows(1), [[1, 1, 4, 5, true]])
})
