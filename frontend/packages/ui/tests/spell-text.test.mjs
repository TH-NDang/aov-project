import assert from "node:assert/strict"
import test from "node:test"
import { spellChargesText, spellCooldownText, spellKeepsCharges, spellSummary } from "../src/lib/spell-text.ts"

test("a cooldown of a minute or more also reads in minutes", () => {
  assert.equal(spellCooldownText(10, "vi-VN"), "10 giây")
  assert.equal(spellCooldownText(90, "vi-VN"), "90 giây ≈ 1.5 phút")
  assert.equal(spellCooldownText(120, "en-US"), "120 s ≈ 2 min")
  assert.equal(spellCooldownText(null, "vi-VN"), "Chưa rõ hồi chiêu")
})

test("a card leaves out the cooldown the game writes before what the talent does", () => {
  assert.equal(spellSummary("120 giây hồi chiêu: trở thành bất khả xâm phạm.", 120), "Trở thành bất khả xâm phạm.")
  assert.equal(spellSummary("Lập tức biến. Hồi chiêu: 120 giây.", 120), "Lập tức biến. Hồi chiêu: 120 giây.")
  assert.equal(spellSummary(null, null), "")
})

test("only a talent with more than one charge tells how many it keeps and how often one comes back", () => {
  assert.equal(spellKeepsCharges({ maxCharges: 1 }), false)
  assert.equal(spellChargesText({ maxCharges: null, chargeRechargeSeconds: null }, "vi-VN"), null)
  assert.equal(
    spellChargesText({ maxCharges: 2, chargeRechargeSeconds: 45 }, "vi-VN"),
    "Tích trữ 2 lần · mỗi lần hồi 45 giây",
  )
  assert.equal(spellChargesText({ maxCharges: 2, chargeRechargeSeconds: null }, "en-US"), "Holds 2 charges")
})
