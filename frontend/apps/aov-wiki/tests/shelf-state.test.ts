import assert from "node:assert/strict"
import test from "node:test"
import { shelfState } from "../src/features/videos/shelf-state.ts"

const answer = (state: { isPending?: boolean; isLoadingError?: boolean }) => ({
  isPending: false,
  isLoadingError: false,
  ...state,
})

test("a list still waiting for its first answer holds the place of its videos", () => {
  assert.equal(shelfState(answer({ isPending: true }), 0), "loading")
})

test("a list whose first answer failed offers to ask again", () => {
  assert.equal(shelfState(answer({ isLoadingError: true }), 0), "failed")
})

test("a list that came back with nothing says it has no videos", () => {
  assert.equal(shelfState(answer({}), 0), "empty")
})

test("a list with videos shows them", () => {
  assert.equal(shelfState(answer({}), 12), "videos")
})
