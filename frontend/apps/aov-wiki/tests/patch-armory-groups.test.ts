import assert from "node:assert/strict"
import { test } from "node:test"
import { armoryGroups } from "../src/lib/patch-armory.ts"

test("items come back by shop group in the shop's order, those of no known group last", () => {
  const item = (id: string, category: string | null) => ({ id, category })
  const groups = armoryGroups(
    [item("boots", "MOVE"), item("blade", "ATTACK"), item("relic", null), item("axe", "ATTACK"), item("odd", "GONE")],
    ["ATTACK", "MAGIC", "MOVE"],
  )
  assert.deepEqual(
    groups.map(({ category, entries }) => [category, entries.map(({ id }) => id)]),
    [
      ["ATTACK", ["blade", "axe"]],
      ["MOVE", ["boots"]],
      [null, ["relic", "odd"]],
    ],
  )
})
