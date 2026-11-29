import assert from "node:assert/strict"
import test from "node:test"
import { entryName, keptRows, placeMemory, scrollArrival } from "../src/lib/scroll-places.ts"

test("going back to the patch list returns to where the reader stood", () => {
  assert.equal(scrollArrival({ action: "POP", pageChanged: true, hash: "", place: 1840 }), "restore")
})

test("opening a patch starts at its top", () => {
  assert.equal(scrollArrival({ action: "PUSH", pageChanged: true, hash: "", place: 600 }), "top")
  assert.equal(scrollArrival({ action: "REPLACE", pageChanged: true, hash: "", place: undefined }), "top")
})

test("a step inside a page leaves the window where it is", () => {
  assert.equal(scrollArrival({ action: "PUSH", pageChanged: false, hash: "", place: undefined }), "stay")
})

test("a page gone back to without a known place starts at its top, an address with a part is left to the page", () => {
  assert.equal(scrollArrival({ action: "POP", pageChanged: true, hash: "", place: undefined }), "top")
  assert.equal(scrollArrival({ action: "POP", pageChanged: false, hash: "#wiki-kit-title", place: 900 }), "stay")
})

test("places survive a reload and keep the newest entries", () => {
  const memory = placeMemory()
  memory.remember("a", { top: 120 })
  memory.remember("a", { rows: { scope: "VN:vi-VN", count: 36 } })
  const again = placeMemory(memory.save())
  assert.deepEqual(again.recall("a"), { top: 120, rows: { scope: "VN:vi-VN", count: 36 } })
  for (let index = 0; index < 80; index++) again.remember(`entry-${index}`, { top: index })
  assert.equal(again.recall("a"), undefined)
  assert.deepEqual(again.recall("entry-79"), { top: 79 })
})

test("what another version saved is dropped, not trusted", () => {
  const memory = placeMemory('{"a":{"top":-5},"b":{"top":"x","rows":{"scope":1}},"c":{"top":40}}')
  assert.equal(memory.recall("a"), undefined)
  assert.equal(memory.recall("b"), undefined)
  assert.deepEqual(memory.recall("c"), { top: 40 })
  assert.equal(placeMemory("not json").recall("c"), undefined)
})

test("the first page of a tab is told apart by its address", () => {
  assert.equal(entryName({ key: "default", pathname: "/updates", search: "" }), "default:/updates")
  assert.equal(entryName({ key: "k3x9", pathname: "/updates", search: "" }), "k3x9")
})

test("a list draws the rows it had only for the same region and language", () => {
  const place = { rows: { scope: "VN:vi-VN", count: 48 } }
  assert.equal(keptRows(place, "VN:vi-VN"), 48)
  assert.equal(keptRows(place, "TH:vi-VN"), 0)
  assert.equal(keptRows(undefined, "VN:vi-VN"), 0)
})
