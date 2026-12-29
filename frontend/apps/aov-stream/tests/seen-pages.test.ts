import assert from "node:assert/strict"
import { test } from "node:test"
import { isUnseen, readSeen, withSeen } from "../src/lib/seen-pages.ts"

const at = (hour: number) => `2026-12-24T${String(hour).padStart(2, "0")}:00:00.000Z`

test("a page has something unseen until the reader caught up with its newest", () => {
  const seen = withSeen(new Map(), "a", Date.parse(at(8)))
  assert.equal(isUnseen(seen, { id: "a", latestAt: at(8) }), false)
  assert.equal(isUnseen(seen, { id: "a", latestAt: at(9) }), true)
  assert.equal(isUnseen(seen, { id: "b", latestAt: at(1) }), true)
})

test("watching an older video of a page takes back nothing that was seen", () => {
  const seen = withSeen(withSeen(new Map(), "a", Date.parse(at(8))), "a", Date.parse(at(3)))
  assert.equal(isUnseen(seen, { id: "a", latestAt: at(8) }), false)
})

test("the pages seen last are remembered, and what cannot be read starts afresh", () => {
  let seen = readSeen(null)
  for (let page = 0; page < 230; page++) seen = withSeen(seen, `page ${page}`, page)
  assert.equal(seen.size, 200)
  assert.equal(seen.has("page 29"), false)
  assert.deepEqual(readSeen(JSON.stringify([...seen])), seen)
  assert.equal(readSeen("{").size, 0)
  assert.deepEqual([...readSeen('[["a", 5], ["b"], 7, [1, 2]]')], [["a", 5]])
})
