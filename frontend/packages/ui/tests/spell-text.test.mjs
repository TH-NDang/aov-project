import assert from "node:assert/strict"
import test from "node:test"
import {
  spellChargesText,
  spellCooldownText,
  spellEffectLines,
  spellKeepsCharges,
  spellRichLine,
  spellTextParts,
} from "../src/lib/spell-text.ts"

test("a cooldown of a minute or more also reads in minutes", () => {
  assert.equal(spellCooldownText(10, "vi-VN"), "10 giây")
  assert.equal(spellCooldownText(90, "vi-VN"), "90 giây ≈ 1.5 phút")
  assert.equal(spellCooldownText(120, "en-US"), "120 s ≈ 2 min")
  assert.equal(spellCooldownText(null, "vi-VN"), "Chưa rõ hồi chiêu")
})

test("each line of the text is one effect, without the cooldown the clock already states", () => {
  assert.deepEqual(
    spellEffectLines("Giảm 20% sát thương.\nTăng 20% miễn thương.\nKéo dài 4 giây.\nHồi chiêu: 90 giây.", {
      cooldownSeconds: 90,
    }),
    ["Giảm 20% sát thương.", "Tăng 20% miễn thương.", "Kéo dài 4 giây."],
  )
  assert.deepEqual(spellEffectLines("Lập tức biến. Hồi chiêu: 120 giây.", { cooldownSeconds: 120 }), ["Lập tức biến."])
  assert.deepEqual(spellEffectLines("120 giây hồi chiêu: trở thành bất khả xâm phạm.", { cooldownSeconds: 120 }), [
    "Trở thành bất khả xâm phạm.",
  ])
  assert.deepEqual(spellEffectLines("Chỉ có trong S1/2026. 90 giây hồi chiêu: Tạo lá chắn.", { cooldownSeconds: 90 }), [
    "Chỉ có trong S1/2026. Tạo lá chắn.",
  ])
  assert.deepEqual(
    spellEffectLines("60-second cooldown: Disables a structure for 5 seconds.", { cooldownSeconds: 60 }),
    ["Disables a structure for 5 seconds."],
  )
  assert.deepEqual(spellEffectLines(null, { cooldownSeconds: null }), [])
})

test("a cooldown that differs from the recorded one stays in the text, so the mismatch is seen", () => {
  assert.deepEqual(spellEffectLines("Lập tức biến. Hồi chiêu: 120 giây.", { cooldownSeconds: 90 }), [
    "Lập tức biến. Hồi chiêu: 120 giây.",
  ])
})

test("the charges leave the text only when the entry records the same numbers", () => {
  const text = "Làm choáng trong 1 giây.\nMỗi 45 giây dự trữ 1 lần, tối đa dự trữ 2 lần.\nHồi chiêu: 10 giây."
  assert.deepEqual(spellEffectLines(text, { cooldownSeconds: 10, maxCharges: 2, chargeRechargeSeconds: 45 }), [
    "Làm choáng trong 1 giây.",
  ])
  assert.deepEqual(spellEffectLines(text, { cooldownSeconds: 10, maxCharges: 2, chargeRechargeSeconds: 40 }), [
    "Làm choáng trong 1 giây.",
    "Mỗi 45 giây dự trữ 1 lần, tối đa dự trữ 2 lần.",
  ])
  const english = "Stuns them for 1 second.\nStores a charge every 45 seconds, up to 2 charges."
  assert.deepEqual(spellEffectLines(english, { cooldownSeconds: 10, maxCharges: 2, chargeRechargeSeconds: 45 }), [
    "Stuns them for 1 second.",
  ])
})

test("a line break inside a sentence does not start a new effect", () => {
  assert.deepEqual(
    spellEffectLines("120 giây hồi chiêu: Trở thành bất\nkhả xâm phạm và bất động trong\n1.5 giây.", {
      cooldownSeconds: 120,
    }),
    ["Trở thành bất khả xâm phạm và bất động trong 1.5 giây."],
  )
})

test("Thai text, without capitals or full stops, keeps one effect a line", () => {
  assert.deepEqual(
    spellEffectLines("ได้รับโล่ 280\nมีผลเป็นเวลา 4 วินาที\nคูลดาวน์: 90 วินาที", { cooldownSeconds: 90 }),
    ["ได้รับโล่ 280", "มีผลเป็นเวลา 4 วินาที"],
  )
  assert.deepEqual(
    spellTextParts("มีผลเป็นเวลา 4 วินาที").map((part) => part.kind),
    ["text", "figure"],
  )
})

test("figures keep their unit and what stands in brackets is told apart", () => {
  assert.deepEqual(
    spellTextParts("Giảm 28 (+2 mỗi cấp tướng) giáp trong 2.5 giây.").map(({ kind, text }) => [kind, text]),
    [
      ["text", "Giảm "],
      ["figure", "28"],
      ["text", " "],
      ["aside", "(+2 mỗi cấp tướng)"],
      ["text", " giáp trong "],
      ["figure", "2.5 giây"],
      ["text", "."],
    ],
  )
  const figures = (line) => spellTextParts(line).flatMap(({ kind, text }) => (kind === "figure" ? [text] : []))
  assert.deepEqual(figures("Hồi 5%–10% máu trong phạm vi 2.5m."), ["5%–10%", "2.5m"])
  assert.deepEqual(figures("Chỉ có trong mùa S1/2026."), [])
})

test("rich text gets the same emphasis around its links, never inside them", () => {
  assert.equal(
    spellRichLine("Tăng 30% <ref=term:toc-chay>tốc chạy 2</ref> (cả nhóm)."),
    "Tăng <b>30%</b> <ref=term:toc-chay>tốc chạy 2</ref> <muted>(cả nhóm)</muted>.",
  )
})

test("only a talent with more than one charge tells how many it keeps and how often one comes back", () => {
  assert.equal(spellKeepsCharges({ maxCharges: 1 }), false)
  assert.equal(spellChargesText({ maxCharges: null, chargeRechargeSeconds: null }, "vi-VN"), null)
  assert.equal(
    spellChargesText({ maxCharges: 2, chargeRechargeSeconds: 45 }, "vi-VN"),
    "Tích trữ 2 lần, mỗi lần hồi 45 giây",
  )
  assert.equal(spellChargesText({ maxCharges: 2, chargeRechargeSeconds: null }, "en-US"), "Holds 2 charges")
})

test("Chinese, Thai and Indonesian texts leave out the same cooldown and charges", () => {
  const punish = { cooldownSeconds: 10, maxCharges: 2, chargeRechargeSeconds: 45 }
  assert.deepEqual(
    spellEffectLines("使其暈眩1秒。\n1.5秒內免疫控制。\n每45秒累積1次，最多累積2次。\n冷卻時間：10秒。", punish),
    ["使其暈眩1秒。", "1.5秒內免疫控制。"],
  )
  assert.deepEqual(
    spellEffectLines("สตันเป้าหมาย 1 วินาที\nสะสมได้ 1 ครั้งทุก 45 วินาที สูงสุด 2 ครั้ง\nคูลดาวน์: 10 วินาที", punish),
    ["สตันเป้าหมาย 1 วินาที"],
  )
  assert.deepEqual(
    spellEffectLines(
      "Memberi stun selama 1 detik.\nMengisi 1 kali setiap 45 detik, maksimal 2 kali.\nCooldown: 10 detik.",
      punish,
    ),
    ["Memberi stun selama 1 detik."],
  )
})

test("figures written straight against Chinese words are figures too", () => {
  assert.deepEqual(spellTextParts("降低28（每級英雄等級+2）點物理防禦，持續2.5秒"), [
    { kind: "text", text: "降低" },
    { kind: "figure", text: "28" },
    { kind: "aside", text: "（每級英雄等級+2）" },
    { kind: "text", text: "點物理防禦，持續" },
    { kind: "figure", text: "2.5秒" },
  ])
})
