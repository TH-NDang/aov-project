import assert from "node:assert/strict"
import test from "node:test"
import { armoryShelves, keepsArmoryEntry } from "../src/lib/patch-armory.ts"

const ORDER = ["cong", "phep", "thu"]
const entries = [
  { name: "Khiên gai", kind: "ADDED", category: "thu" },
  { name: "Bùa sức mạnh", kind: "REMOVED", category: "cong" },
  { name: "Huyết trượng", kind: "BALANCE", category: "phep" },
  { name: "Chùy cổ", kind: "BALANCE", category: "cong" },
  { name: "Huy hiệu ánh sáng", kind: "REWORK", category: null },
  { name: "Giày", kind: "BALANCE", category: "toc-chay-cu" },
]

test("new and removed entries stand apart, and the rest group in the shop's order", () => {
  const shelves = armoryShelves(entries, ORDER)
  assert.deepEqual(
    shelves.added.map((entry) => entry.name),
    ["Khiên gai"],
  )
  assert.deepEqual(
    shelves.removed.map((entry) => entry.name),
    ["Bùa sức mạnh"],
  )
  assert.deepEqual(
    shelves.groups.map(({ category, entries }) => [category, entries.map((entry) => entry.name)]),
    [
      ["cong", ["Chùy cổ"]],
      ["phep", ["Huyết trượng"]],
      [null, ["Huy hiệu ánh sáng", "Giày"]],
    ],
  )
})

test("a group runs from its highest tier down, a tier keeping the order of the patch", () => {
  const shelves = armoryShelves(
    [
      { name: "Cường công", kind: "BUFF", category: "phep", tier: 2 },
      { name: "Ma hỏa", kind: "BUFF", category: "phep", tier: 1 },
      { name: "Đấu khí", kind: "NERF", category: "phep", tier: 3 },
      { name: "Bất diệt", kind: "NERF", category: "phep", tier: null },
      { name: "Cố thủ", kind: "NERF", category: "phep", tier: 2 },
    ],
    ORDER,
  )
  assert.deepEqual(
    shelves.groups[0].entries.map((entry) => entry.name),
    ["Đấu khí", "Cường công", "Cố thủ", "Ma hỏa", "Bất diệt"],
  )
})

test("a group filter keeps only the changed entries of that group", () => {
  const kept = entries.filter((entry) => keepsArmoryEntry({ category: "cong" }, entry, ORDER))
  assert.deepEqual(
    kept.map((entry) => entry.name),
    ["Chùy cổ"],
  )
  assert.equal(entries.filter((entry) => keepsArmoryEntry("added", entry, ORDER)).length, 1)
  assert.equal(entries.filter((entry) => keepsArmoryEntry(null, entry, ORDER)).length, entries.length)
})
