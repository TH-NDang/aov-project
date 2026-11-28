import assert from "node:assert/strict"
import { test } from "node:test"
import { keyBatcher } from "../src/lib/key-batch.ts"

/** Runs the batch only when the test says so, as one turn ending. */
const manual = () => {
  let run = () => {}
  return { schedule: (next: () => void) => void (run = next), turn: () => run() }
}

test("keys asked in the same turn go out in one request, a repeated key once", async () => {
  const asked: string[][] = []
  const clock = manual()
  const load = keyBatcher(
    async (keys) => (asked.push(keys), new Map(keys.map((key) => [key, key.toUpperCase()]))),
    60,
    clock.schedule,
  )

  const answers = Promise.all([load("a"), load("b"), load("a")])
  clock.turn()

  assert.deepEqual(await answers, ["A", "B", "A"])
  assert.deepEqual(asked, [["a", "b"]])
})

test("more keys than the limit are split into several requests", async () => {
  const asked: string[][] = []
  const clock = manual()
  const load = keyBatcher(async (keys) => (asked.push(keys), new Map<string, string>()), 2, clock.schedule)

  const answers = Promise.all(["a", "b", "c"].map(load))
  clock.turn()

  assert.deepEqual(await answers, [null, null, null])
  assert.deepEqual(asked, [["a", "b"], ["c"]])
})

test("a failed request rejects every key it carried", async () => {
  const clock = manual()
  const load = keyBatcher<string>(async () => Promise.reject(new Error("down")), 60, clock.schedule)

  const answer = load("a")
  clock.turn()

  await assert.rejects(answer, /down/)
})
