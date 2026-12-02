import assert from "node:assert/strict"
import { test } from "node:test"
import { derivedSkillTextLine } from "../src/lib/hero-skill-text.ts"

const vietnamese = (vi: string) => vi
const english = (_: string, en: string) => en

test("an earlier patch says its skill numbers come from the patch notes, and how many changes the text misses", () => {
  assert.equal(
    derivedSkillTextLine({ applied: 3, unapplied: 0, mechanics: 0 }, vietnamese),
    "Số liệu kỹ năng ở bản này được suy ra từ ghi chú cập nhật.",
  )
  assert.equal(
    derivedSkillTextLine({ applied: 3, unapplied: 1, mechanics: 1 }, vietnamese),
    "Số liệu kỹ năng ở bản này được suy ra từ ghi chú cập nhật; 2 thay đổi chưa có trong mô tả.",
  )
  assert.equal(
    derivedSkillTextLine({ applied: 0, unapplied: 0, mechanics: 1 }, english),
    "1 patch-note change is not in the text yet.",
  )
  assert.equal(derivedSkillTextLine({ applied: 0, unapplied: 0, mechanics: 0 }, english), null)
})
