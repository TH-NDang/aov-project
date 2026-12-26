import assert from "node:assert/strict"
import { test } from "node:test"
import {
  effectsOnce,
  enchantmentEffect,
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
  assert.deepEqual(effects, [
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

test("tells a unique effect once, at its strongest, with every item that carries it", () => {
  const [told, ...others] = effectsOnce([
    { ...piercing(10), from: ["huyet-cung"] },
    { ...piercing(20), from: ["diet-than-cung"] },
  ])
  assert.equal(told?.text, "+20% Xuyên giáp")
  assert.deepEqual(told?.from, ["diet-than-cung", "huyet-cung"])
  assert.equal(others.length, 0)
})

test("keeps effects of one name apart when their words differ", () => {
  const effect = (text: string, from: string) =>
    ({ use: "PASSIVE", name: "Hồi phục", seconds: [], text, from: [from] }) as const
  const told = effectsOnce([effect("Hồi 2% máu.", "a"), effect("Hồi 3% máu.", "b"), effect("Hồi 2% máu.", "c")])
  assert.deepEqual(
    told.map(({ from }) => from),
    [["a", "c"], ["b"]],
  )
})
