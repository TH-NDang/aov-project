import assert from "node:assert/strict"
import { test } from "node:test"
import type { BuildStep } from "@aov/community-contracts"
import { buildOf } from "../src/lib/build-view.ts"
import { loadoutWords, pathNotes } from "../src/lib/build-words.ts"
import { catalogOf, participant as seat, reference } from "./fixtures/loadout.ts"

const vi = (text: string) => text
const en = (_: string, text: string) => text

const catalog = catalogOf({
  spells: [reference("flash", null, "Tốc biến")],
  enchantments: [reference("demon", 3, "Ma tính")],
  items: [
    reference("boots", 2, "Giày hộ vệ"),
    reference("spear", 3, "Thương Longinus"),
    reference("armor", 3, "Giáp hộ mệnh"),
    reference("sword", 2, "Kiếm"),
  ],
})

test("a loadout is told in words, each kind by its name", () => {
  const player = seat({
    spell: { id: "flash" },
    enchantments: { status: "PARTIAL", entries: [{ selection: { id: "demon" }, primary: true, tier: 3 }] },
    build: [
      { item: { id: "boots" }, role: "CORE" },
      { item: { id: "spear" }, role: "CORE", sold: true },
      { item: { id: "armor" }, role: "PROTECTIVE" },
      { item: { name: "Món lạ" }, role: "CORE" },
    ],
  })

  assert.equal(
    loadoutWords(player, catalog, buildOf(player, catalog), vi),
    "Phụ trợ: Tốc biến. Phù hiệu: Ma tính. Trang bị: Giày hộ vệ, Món lạ. Bảo hộ: Giáp hộ mệnh. Đã bán: Thương Longinus.",
  )
})

test("a whole emblem set is told branch by branch, and items built into others beside those sold", () => {
  const whole = catalogOf({
    ...catalog,
    enchantments: [
      reference("demon", 3, "Ma tính"),
      reference("guard", 2, "Cố thủ"),
      reference("leech", 1, "Hấp huyết"),
      reference("keen", 1, "Nhạy bén"),
      reference("pump", 2, "Bơm máu"),
    ],
  })
  const emblem = (id: string, primary: boolean, tier: number) => ({ selection: { id }, primary, tier })
  const player = seat({
    enchantments: {
      status: "KNOWN",
      entries: [
        emblem("demon", true, 3),
        emblem("guard", true, 2),
        emblem("leech", true, 1),
        emblem("pump", false, 2),
        emblem("keen", false, 1),
      ],
    },
    build: [
      { item: { id: "sword" }, role: "CORE" },
      { item: { id: "boots" }, role: "CORE", sold: true },
      { item: { id: "spear" }, role: "CORE", from: [{ id: "sword" }] },
    ],
  })
  const build = buildOf(player, whole)

  assert.equal(
    loadoutWords(player, whole, build, vi),
    "Phù hiệu: Ma tính, Cố thủ, Hấp huyết; nhánh phụ: Nhạy bén, Bơm máu. Trang bị: Thương Longinus. " +
      "Đã lên món khác: Kiếm. Đã bán: Giày hộ vệ.",
  )
  assert.equal(
    loadoutWords(player, whole, build, en),
    "Enchantments: Ma tính, Cố thủ, Hấp huyết; secondary branch: Nhạy bén, Bơm máu. Items: Thương Longinus. " +
      "Built into others: Kiếm. Sold: Giày hộ vệ.",
  )
})

test("an arcana page is told stone by stone, how many of each first", () => {
  const stones = catalogOf({
    ...catalog,
    arcana: [
      { ...reference("ruin", 3, "Hủy Diệt"), color: "RED" },
      { ...reference("gale", 3, "Tật Phong"), color: "PURPLE" },
      { ...reference("ward", 3, "Thủ Hộ"), color: "GREEN" },
    ],
  })
  const player = seat({
    arcana: {
      status: "KNOWN",
      entries: [
        { selection: { id: "ward" }, count: 10 },
        { selection: { id: "ruin" }, count: 10 },
        { selection: { id: "gale" }, count: 10 },
      ],
    },
  })

  assert.equal(loadoutWords(player, stones, null, vi), "Bảng ngọc: 10 Hủy Diệt, 10 Tật Phong, 10 Thủ Hộ.")
  assert.equal(loadoutWords(player, stones, null, en), "Arcana: 10 Hủy Diệt, 10 Tật Phong, 10 Thủ Hộ.")
})

const path = (...build: BuildStep[]) => buildOf(seat({ build }), catalog)!.path

test("a line of the path tells how long a lower item was held and what it went into", () => {
  const [sword, spear] = path(
    { item: { id: "sword" }, role: "CORE", atSeconds: 110 },
    { item: { id: "spear" }, role: "CORE", from: [{ id: "sword" }], atSeconds: 950 },
  )

  assert.deepEqual(pathNotes(sword!, catalog, vi), {
    tier: "Cấp 2",
    fate: "giữ 14 phút, lên Thương Longinus",
    lineage: null,
  })
  assert.deepEqual(pathNotes(spear!, catalog, vi), { tier: null, fate: null, lineage: "từ Kiếm mua lúc 1:50" })
  assert.equal(pathNotes(sword!, catalog, en).fate, "held 14 min, then built into Thương Longinus")
})

test("a line of the path tells when an item was sold and for what", () => {
  const [boots, , armor] = path(
    { item: { id: "boots" }, role: "CORE", atSeconds: 220 },
    { item: { id: "spear" }, role: "CORE", sold: true },
    { item: { id: "armor" }, role: "PROTECTIVE", replaces: [{ id: "boots" }], atSeconds: 1300 },
  )
  const notes = path({ item: { id: "spear" }, role: "CORE", sold: true }).map((step) => pathNotes(step, catalog, vi))

  assert.deepEqual(pathNotes(boots!, catalog, vi), {
    tier: "Cấp 2",
    fate: "bán lúc 21:40 lấy Giáp hộ mệnh",
    lineage: null,
  })
  assert.equal(pathNotes(armor!, catalog, vi).lineage, "thay Giày hộ vệ")
  assert.deepEqual(notes, [{ tier: null, fate: "bán trước khi hết ván", lineage: null }])
})

test("a line without the times of its items tells what became of it without them", () => {
  const [sword] = path(
    { item: { id: "sword" }, role: "CORE" },
    { item: { id: "spear" }, role: "CORE", from: [{ id: "sword" }] },
  )

  assert.equal(pathNotes(sword!, catalog, vi).fate, "lên Thương Longinus")
})

test("what nobody saw is left out of the words, and a loadout without anything has none", () => {
  const player = seat({ spell: { id: "flash" } })

  assert.equal(loadoutWords(player, catalog, null, en), "Spell: Tốc biến.")
  assert.equal(loadoutWords(seat(), catalog, null, vi), "")
})
