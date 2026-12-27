import assert from "node:assert/strict"
import { test } from "node:test"
import {
  enchantmentEffect,
  idleEffects,
  itemEffects,
  type BuildEffect,
} from "../src/features/warehouse/build/build-effect-lines.ts"

type Item = Parameters<typeof itemEffects>[0]
type Enchantment = Parameters<typeof enchantmentEffect>[0]

const item = (description: string, effects: Item["content"]["effects"]) =>
  ({
    content: { stats: [], effects, translations: [{ locale: "vi-VN", name: "Món", description }] },
  }) as unknown as Item
const enchantment = (description: string, content: Partial<Enchantment["content"]>) =>
  ({ content: { ...content, translations: [{ locale: "vi-VN", name: "Phù hiệu", description }] } }) as Enchantment
const piercing = (value: number): BuildEffect => ({
  use: "PASSIVE",
  name: "Xuyên thấu",
  seconds: [],
  text: `+${value}% Xuyên giáp`,
  unique: "xuyen-thau",
  amount: value,
})

test("tells how an item's effect comes to work, with its cooldown out of its text", () => {
  const effects = itemEffects(
    item(
      [
        "Kích hoạt duy nhất – Xạ Nhật: Tăng tầm bắn trong 5 giây. Hồi chiêu: 60 giây.",
        "Nội tại duy nhất – Ngắm chuẩn: Đòn đánh thường gây thêm 50 sát thương vật lý. Hồi chiêu: 0.35 giây.",
      ].join("\n"),
      [
        { key: "xa-nhat", activation: "ACTIVE", unique: true, cooldownSeconds: 60, grants: [] },
        { key: "ngam-chuan", activation: "PASSIVE", unique: true, cooldownSeconds: 0.35, grants: [] },
      ],
    ),
    "vi-VN",
  )
  const told = effects.map(({ use, name, seconds, text }) => ({ use, name, seconds, text }))
  assert.deepEqual(told, [
    { use: "ACTIVE", name: "Xạ Nhật", seconds: [60], text: "Tăng tầm bắn trong 5 giây." },
    {
      use: "PASSIVE",
      name: "Ngắm chuẩn",
      seconds: [0.35],
      text: "Đòn đánh thường gây thêm 50 sát thương vật lý.",
    },
  ])
})

test("gives both ends of a cooldown that grows, and none where there is none", () => {
  const revive = enchantment("Hồi sinh tại chỗ. Hồi chiêu: 100–310 giây.", {
    activation: "ACTIVE",
    cooldownSeconds: 100,
    cooldownMaxSeconds: 310,
  })
  assert.deepEqual(enchantmentEffect(revive, "vi-VN"), {
    use: "ACTIVE",
    name: null,
    seconds: [100, 310],
    text: "Hồi sinh tại chỗ.",
  })
  assert.deepEqual(enchantmentEffect(enchantment("Nhận công phép.", {}), "vi-VN").seconds, [])
})

test("leaves a cooldown told in brackets where it stands, and does not tell it again", () => {
  const [effect] = itemEffects(
    item("Nội tại duy nhất – Hậu cần: Hút vàng trên toàn bản đồ (hồi chiêu: 10 giây). Dùng được một lần.", [
      { key: "hau-can", unique: false, cooldownSeconds: 10, grants: [] },
    ]),
    "vi-VN",
  )
  assert.match(effect!.text, /hồi chiêu: 10 giây/)
  assert.deepEqual(effect!.seconds, [])
})

test("only the strongest of a unique effect works, and of two alike the first", () => {
  const weak = piercing(10)
  const strong = piercing(20)
  const again = piercing(20)
  const idle = idleEffects([
    { piece: "huyet-cung", effects: [weak] },
    { piece: "diet-than-cung", effects: [strong] },
    { piece: "cung-khac", effects: [again] },
  ])
  assert.equal(idle.get(weak), "diet-than-cung")
  assert.equal(idle.get(strong), undefined)
  assert.equal(idle.get(again), "diet-than-cung")
})

test("an effect that is not unique works on every item that has it", () => {
  const swap = (): BuildEffect => ({ use: "PASSIVE", name: null, seconds: [], text: "Hoán đổi miễn phí." })
  assert.equal(
    idleEffects([
      { piece: "a", effects: [swap()] },
      { piece: "b", effects: [swap()] },
    ]).size,
    0,
  )
})
