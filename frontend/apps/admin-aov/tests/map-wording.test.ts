import assert from "node:assert/strict"
import { test } from "node:test"
import { emptyMap, emptyObject, missingMapLabel } from "../src/features/game-modes/map/map-edit-model"
import { withWording, wordingOf } from "../src/features/game-modes/map/map-wording"

test("a wording is set beside the translations of its text and taken away without them", () => {
  const words = { "Trực chỉ": { "en-US": "Marches on" } }
  const set = withWording(words, " Trực chỉ ", "Đi thẳng tới")

  assert.equal(wordingOf(set, "Trực chỉ"), "Đi thẳng tới")
  assert.deepEqual(withWording(set, "Trực chỉ", " "), words)
  assert.deepEqual(withWording(withWording(undefined, "Một câu", "Câu"), "Một câu", ""), {})
})

test("a text the game changed is named by what it belongs to", () => {
  const content = { ...emptyMap(), objects: [{ ...emptyObject("STRUCTURE"), name: "Trụ trong" }] }

  assert.equal(
    missingMapLabel("objects[0].sections[1].body", content),
    "Trụ trong, đoạn 2: chữ trong game đã đổi, viết lại phần Wiki hiện",
  )
  assert.equal(missingMapLabel("objects[0].positions", content), "Trụ trong: chưa đặt vị trí")
})
