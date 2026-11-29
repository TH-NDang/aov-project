import assert from "node:assert/strict"
import { test } from "node:test"
import { pressed, topReactions, withReaction } from "../src/features/community/model/reactions.ts"

test("the reactions given most come first, at most three, a tie in the picker's order", () => {
  assert.deepEqual(topReactions({ likes: 9, reactions: { LIKE: 2, SAD: 2, HAHA: 4, WOW: 1 } }), ["HAHA", "LIKE", "SAD"])
})

test("a total without kinds, from an older service, reads as likes", () => {
  assert.deepEqual(topReactions({ likes: 3, reactions: {} }), ["LIKE"])
  assert.deepEqual(topReactions({ likes: 0, reactions: {} }), [])
})

test("changing a reaction moves one count from the old kind to the new one", () => {
  assert.deepEqual(withReaction({ reaction: "LIKE", likes: 3, reactions: { LIKE: 2, LOVE: 1 } }, "LOVE"), {
    reaction: "LOVE",
    likes: 3,
    reactions: { LIKE: 1, LOVE: 2 },
  })
})

test("taking a reaction back drops its kind when nobody else gave it", () => {
  assert.deepEqual(withReaction({ reaction: "WOW", likes: 2, reactions: { WOW: 1, LIKE: 1 } }, null), {
    reaction: null,
    likes: 1,
    reactions: { LIKE: 1 },
  })
})

test("a plain press likes, or takes back whatever was given", () => {
  assert.equal(pressed(null), "LIKE")
  assert.equal(pressed("HAHA"), null)
})
