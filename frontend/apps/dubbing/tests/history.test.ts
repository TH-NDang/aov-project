import assert from "node:assert/strict"
import { test } from "node:test"
import { NO_HISTORY, remember, stepBack, stepForth } from "../src/model/history.ts"
import type { Step } from "../src/model/edits.ts"

const step = (bed: number, before: number, key?: string): Step => ({
  forth: [{ kind: "project", bed }],
  back: [{ kind: "project", bed: before }],
  key,
})

test("a step taken back can be taken again", () => {
  const back = stepBack(remember(NO_HISTORY, step(2, 1), 0))!
  assert.deepEqual(back.edits, [{ kind: "project", bed: 1 }])
  assert.deepEqual(stepForth(back.history)!.edits, [{ kind: "project", bed: 2 }])
})

test("a slider drawn along is one step back to where it was", () => {
  let history = remember(NO_HISTORY, step(2, 1, "bed"), 0)
  history = remember(history, step(3, 2, "bed"), 400)
  assert.equal(history.past.length, 1)
  assert.deepEqual(stepBack(history)!.edits, [{ kind: "project", bed: 1 }])
})

test("the same slider moved again later is a step of its own", () => {
  const history = remember(remember(NO_HISTORY, step(2, 1, "bed"), 0), step(3, 2, "bed"), 9000)
  assert.equal(history.past.length, 2)
})

test("a new step ends the way forward", () => {
  const back = stepBack(remember(NO_HISTORY, step(2, 1), 0))!
  assert.equal(stepForth(remember(back.history, step(5, 1), 10)), null)
})
