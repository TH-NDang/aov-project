import assert from "node:assert/strict"
import test from "node:test"
import { withoutCooldown } from "../src/features/warehouse/items/item-reading-model.ts"

test("the closing sentence that only repeats the cooldown is left out", () => {
  assert.equal(
    withoutCooldown("Sát thương phản lại tăng lên đến 25%. Hồi chiêu: 75 giây."),
    "Sát thương phản lại tăng lên đến 25%.",
  )
  assert.equal(withoutCooldown("Gain a shield. Cooldown: 60 seconds"), "Gain a shield.")
})

test("a cooldown told inside a sentence stays, for the sentence needs it", () => {
  const told = "Có thể hút vàng trên toàn bản đồ 1 lần (hồi chiêu: 10 giây). Khi tích đủ 600 vàng thì mở khóa."
  assert.equal(withoutCooldown(told), told)
})
