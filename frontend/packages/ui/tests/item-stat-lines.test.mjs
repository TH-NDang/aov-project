import assert from "node:assert/strict"
import { test } from "node:test"
import { splitStatLines } from "../src/lib/item-stat-lines.ts"

test("the stats an item's text opens with stand apart from what it does", () => {
  const effects = ["Nội tại duy nhất – Chúc phúc: Hồi máu bằng 50% sát thương gây ra.", "+60 Xuyên giáp"]
  assert.deepEqual(splitStatLines(`+1100 Máu tối đa\n+7.5% Giảm hồi chiêu\n\n${effects.join("\n\n")}`), {
    stats: [
      { amount: "+1100", stat: "Máu tối đa" },
      { amount: "+7.5%", stat: "Giảm hồi chiêu" },
    ],
    effects,
  })
})

test("a text written without spaces after its figures is read the same way", () => {
  assert.deepEqual(splitStatLines("+150護甲\r\n+10%冷卻縮減").stats, [
    { amount: "+150", stat: "護甲" },
    { amount: "+10%", stat: "冷卻縮減" },
  ])
})

test("a text that opens with an effect has no stats of its own", () => {
  const text = "Nội tại duy nhất: +5% Giảm hồi chiêu"
  assert.deepEqual(splitStatLines(text), { stats: [], effects: [text] })
})

test("an item that only gives stats leaves nothing to read", () => {
  assert.deepEqual(splitStatLines("+450 Máu tối đa\n+150 Giáp").effects, [])
})
