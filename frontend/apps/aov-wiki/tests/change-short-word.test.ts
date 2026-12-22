import assert from "node:assert/strict"
import { test } from "node:test"
import { changeShortWord, countsByTag } from "../src/lib/change-short-word.ts"

test("a change is tagged with the word players use for its tone", () => {
  assert.equal(changeShortWord("BUFF", "up"), "Buff")
  assert.equal(changeShortWord("NERF", "down"), "Nerf")
  assert.equal(changeShortWord("ADJUSTMENT", "adjust"), "Tweak")
})

test("a fix keeps its own word rather than reading as a tweak", () => {
  assert.equal(changeShortWord("FIX", "adjust"), "Fix")
  assert.equal(changeShortWord("BUG_FIX", "adjust"), "Fix")
})

test("an unknown tone reads as a tweak", () => {
  assert.equal(changeShortWord("SOMETHING", "elsewhere"), "Tweak")
})

test("kinds that share a tag are counted together, in the order of the change lists", () => {
  const tones: Record<string, string> = { BALANCE: "adjust", ADJUSTMENT: "adjust", ADDED: "new", REWORK: "rework" }
  const ranks: Record<string, number> = { ADDED: 0, REWORK: 1, BALANCE: 2, ADJUSTMENT: 3 }
  const counted = countsByTag(
    new Map([
      ["BALANCE", 68],
      ["ADDED", 14],
      ["ADJUSTMENT", 3],
      ["REWORK", 3],
    ]),
    (kind) => tones[kind]!,
    (kind) => ranks[kind]!,
  )
  assert.deepEqual(counted, [
    ["ADDED", 14],
    ["REWORK", 3],
    ["BALANCE", 71],
  ])
})
