import assert from "node:assert/strict"
import test from "node:test"

import { formulaText, rankValues } from "../src/lib/skill-rank-values.ts"

test("rank values expanded from a formula keep the game's decimal dot", () => {
  assert.deepEqual(rankValues("8 - 0.3/cấp chiêu", 3), ["8", "7.7", "7.4"])
})

test("a share of a combat stat reads as a percentage with the game's decimal dot", () => {
  assert.deepEqual(rankValues("450 + 90*(rank-1) + 0.075*magicAttack", 2), [
    "450 + 7.5% Công phép",
    "540 + 7.5% Công phép",
  ])
})

test("a formula reads the glossary's way: the level 1 value, then what each skill level adds in brackets", () => {
  assert.equal(formulaText("12 - 0.4*(rank-1)"), "12 (−0.4/cấp chiêu)")
  assert.equal(formulaText("425 + 50*(rank-1) + 0.6*magicAttack"), "425 (+50/cấp chiêu) + 60% Công phép")
  assert.equal(formulaText("90 + 6*heroLevel + 0.14*magicAttack"), "90 (+6 mỗi cấp tướng) + 14% Công phép")
  assert.equal(
    formulaText("100 + 20*(rank-1) + (0.4 + 0.05*(rank-1))*physicalAttack", "en-US"),
    "100 (+20/ability level) + 40% (+5%/ability level) Attack Damage",
  )
  // Shares keep their order, and words after the formula stay as written.
  assert.equal(
    formulaText("350 + 70*(rank-1) + 1.0*magicAttack + 0.4*physicalAttack mỗi 0.5 giây"),
    "350 (+70/cấp chiêu) + 100% Công phép + 40% Công vật lý mỗi 0.5 giây",
  )
})

test("older notes in words read the glossary's way too", () => {
  assert.equal(formulaText("8 - 0.3/cấp chiêu"), "8 (−0.3/cấp chiêu)")
  assert.equal(formulaText("150 + 50/cấp chiêu + 0.3 công phép"), "150 (+50/cấp chiêu) + 30% Công phép")
  assert.equal(formulaText("30% (+4% mỗi cấp chiêu)"), "30% (+4%/cấp chiêu)")
  assert.equal(formulaText("182~364 + 0.28*bonusPhysicalAttack"), "182–364 + 28% Công vật lý cộng thêm")
  // A note no formula reads still starts the glossary's way.
  assert.equal(
    formulaText("500 + 70/cấp chiêu + 0.7 công phép + 8% máu cộng thêm"),
    "500 (+70/cấp chiêu) + 0.7 công phép + 8% máu cộng thêm",
  )
})

test("plain numbers, lists by level, prose and uneven formulas are not rewritten", () => {
  for (const value of ["12", "5m", "15/24/33/42/51/60 (+6% công phép)", "Gây 45 (+0.23 công vật lý) sát thương chuẩn."])
    assert.equal(formulaText(value), null)
  assert.equal(formulaText("-0.5*magicAttack/(heroLevel+1)"), null)
  assert.equal(formulaText("45 (+6/cấp chiêu) + 0.3 công vật lý + 0.1 giáp"), null)
})

test("rank values in the thousands have no thousands separator", () => {
  assert.deepEqual(rankValues("1200 + 150/cấp chiêu", 2), ["1200", "1350"])
})
