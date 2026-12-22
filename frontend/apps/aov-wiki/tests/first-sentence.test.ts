import assert from "node:assert/strict"
import test from "node:test"
import { firstSentence } from "../src/lib/first-sentence.ts"

test("only the first sentence of a text is kept, whatever ends it", () => {
  assert.equal(firstSentence("Hits faster. Capped at 200%."), "Hits faster.")
  assert.equal(firstSentence("Faster!\nCapped at 200%."), "Faster!")
})

test("a point inside a number ends no sentence, and a text without an end stays whole", () => {
  assert.equal(firstSentence("Deals 1.5 times the damage. Once."), "Deals 1.5 times the damage.")
  assert.equal(firstSentence("Damage taken"), "Damage taken")
})
