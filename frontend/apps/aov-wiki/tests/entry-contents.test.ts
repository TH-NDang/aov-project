import assert from "node:assert/strict"
import { test } from "node:test"
import { contentsWords, entryContents } from "../src/lib/entry-contents.ts"
import type { WarehouseContent, WarehouseEntry, WarehouseKind } from "../src/lib/warehouse-types.ts"

const entry = (
  kind: WarehouseKind,
  name: string,
  content: Partial<WarehouseContent> & { description?: string; summary?: string },
): WarehouseEntry & { kind: WarehouseKind } => ({
  id: name,
  code: name,
  kind,
  revision: { id: name, state: "PUBLISHED", cause: "", effectiveFromPatchVariantId: null, publishedAt: null },
  content: {
    iconAssetId: null,
    translations: [
      { locale: "vi-VN", name, description: content.description ?? null, summary: content.summary ?? null },
    ],
    ...content,
  },
})

test("an item gives its stats, what it does, its price and what it is built from", () => {
  const blade = entry("items", "Kiếm dài", {})
  const item = entry("items", "Khiên hoàng kim", {
    price: 2040,
    recipeStatus: "VERIFIED",
    components: [
      { itemId: "Kiếm dài", quantity: 2 },
      { itemId: "not in the shop", quantity: 1 },
    ],
    description:
      "+1100 Máu tối đa\n+7.5% Giảm hồi chiêu\n\nNội tại duy nhất – Chúc phúc: Hồi <b>50%</b> máu.\nKích hoạt: Tăng tốc.",
  })
  assert.deepEqual(
    entryContents(item, "vi-VN", (id) => (id === blade.id ? blade : undefined)),
    {
      stats: [
        { label: "Máu tối đa", amount: "+1100" },
        { label: "Giảm hồi chiêu", amount: "+7.5%" },
      ],
      effects: [
        { lead: "Chúc phúc", text: "Hồi 50% máu." },
        { lead: "Kích hoạt", text: "Tăng tốc." },
      ],
      price: 2040,
      parts: [{ id: "Kiếm dài", name: "Kiếm dài", image: undefined, quantity: 2 }],
    },
  )
})

test("a passive named as its item is led by how it works", () => {
  const item = entry("items", "Thánh quang xạ thể", {
    description: "+40 Công vật lý\n\nNội tại – Thánh quang xạ thể: Tăng 25% tốc đánh.",
  })
  const gives = entryContents(item, "vi-VN")
  assert.deepEqual(gives?.effects, [{ lead: "Nội tại", text: "Tăng 25% tốc đánh." }])
  assert.equal(gives && contentsWords(gives), "+40 Công vật lý. Nội tại: Tăng 25% tốc đánh.")
})

test("a recipe that is not confirmed stays out", () => {
  const item = entry("items", "Lông Vũ", {
    recipeStatus: "UNKNOWN",
    components: [{ itemId: "a", quantity: 1 }],
    description: "+5% Tốc chạy",
  })
  assert.deepEqual(entryContents(item, "vi-VN", () => item)?.parts, [])
})

test("an arcana gives its stats once, though its description repeats them", () => {
  const arcana = entry("arcana", "Đỏ III Tốc đánh/Giáp", {
    description: "Tốc đánh +1%; Giáp +2.3",
    stats: [
      { key: "attack-speed", value: 1, unit: "%" },
      { key: "armor", value: 2.3, unit: null },
    ],
  })
  assert.deepEqual(entryContents(arcana, "vi-VN"), {
    stats: [
      { label: "Tốc đánh", amount: "+1%" },
      { label: "Giáp", amount: "+2.3" },
    ],
    effects: [],
    parts: [],
  })
})

test("an enchantment and a talent say what they do in the words of the game", () => {
  assert.deepEqual(
    entryContents(entry("enchantments", "Cứu viện", { description: "Hồi 210 máu." }), "vi-VN")?.effects,
    [{ text: "Hồi 210 máu." }],
  )
  const talent = entryContents(
    entry("spells", "Tốc biến", { description: "Dịch chuyển một đoạn ngắn.", cooldownSeconds: 45 }),
    "vi-VN",
  )
  assert.deepEqual(talent?.stats, [{ label: "Hồi chiêu", amount: "45 giây" }])
  assert.deepEqual(talent?.effects, [{ text: "Dịch chuyển một đoạn ngắn." }])
})

test("an entry with only a summary gives that, and one with nothing recorded gives nothing", () => {
  assert.deepEqual(entryContents(entry("enchantments", "Sân nhà", { summary: "Tốc chạy" }), "vi-VN")?.effects, [
    { text: "Tốc chạy" },
  ])
  assert.equal(entryContents(entry("items", "Huyết thạch", { price: 300 }), "vi-VN"), undefined)
})
