import assert from "node:assert/strict"
import test from "node:test"

import { uiPhrases, untranslated } from "../lint/ui-text.ts"

const read = (source, path = "sample.tsx") =>
  uiPhrases(source, path).map(({ vietnamese, english }) => [vietnamese, english])

test("a call with the Vietnamese and then the English reads as one phrase", () => {
  assert.deepEqual(read('text("Đóng", "Close")'), [["Đóng", "Close"]])
  assert.deepEqual(read('wikiText(locale, "Đóng", "Close")'), [["Đóng", "Close"]])
})

test("the English of a call or a { vi, en } object may quote a Vietnamese name", () => {
  assert.deepEqual(read('text("Như chúc phúc “Trái tim”", "As with a “Trái tim” blessing")'), [
    ["Như chúc phúc “Trái tim”", "As with a “Trái tim” blessing"],
  ])
  assert.deepEqual(read('const blessing = { vi: "Trái tim", en: "The “Trái tim” blessing" }'), [
    ["Trái tim", "The “Trái tim” blessing"],
  ])
  assert.deepEqual(read('join("Rừng", "Đường giữa")'), [
    ["Rừng", null],
    ["Đường giữa", null],
  ])
  assert.deepEqual(read('const names = ["Như chúc phúc", "As with a “Trái tim” blessing"]'), [
    ["Như chúc phúc", null],
    ["As with a “Trái tim” blessing", null],
  ])
})

test("a placeholder is named after what it reads, and words inside it are read apart", () => {
  assert.deepEqual(read("text(`Xem ${count} thay đổi`, `Show ${count} changes`)"), [
    ["Xem {count} thay đổi", "Show {count} changes"],
  ])
  assert.deepEqual(read('const label = `${text("Phát", "Play")}: ${video.title}`'), [["Phát", "Play"]])
})

test("an English that depends on a count reads as both forms", () => {
  assert.deepEqual(read('text(`${count} món`, count === 1 ? "1 item" : `${count} items`)'), [
    ["{count} món", "1 item / {count} items"],
  ])
})

test("tables keep the English beside the Vietnamese in rows, objects and maps", () => {
  assert.deepEqual(read('const rows = [["HP", "Máu", "HP", icon]]'), [["Máu", "HP"]])
  assert.deepEqual(read('const tab = { key: "units", label: "Quân cờ", english: "Units" }'), [["Quân cờ", "Units"]])
  assert.deepEqual(read('const trait = { vi: "Lướt", en: "Dash", shortVi: "Lướt ngắn", shortEn: "Short dash" }'), [
    ["Lướt", "Dash"],
    ["Lướt ngắn", "Short dash"],
  ])
  assert.deepEqual(read('const labels = { "Công vật lý": "Attack Damage" }'), [["Công vật lý", "Attack Damage"]])
})

test("a choice between the two languages reads as one phrase", () => {
  assert.deepEqual(read('const word = english ? "Heroes" : "Tướng"'), [["Tướng", "Heroes"]])
})

test("Vietnamese with no English is a phrase without English", () => {
  assert.deepEqual(read('const label = "Đỡ đòn"'), [["Đỡ đòn", null]])
  assert.deepEqual(read('text("Đóng", "Đóng")'), [["Đóng", null]])
})

test("two Vietnamese strings side by side are two phrases, not a translation", () => {
  assert.deepEqual(read('const lanes = ["Rừng", "Đường giữa"]'), [
    ["Rừng", null],
    ["Đường giữa", null],
  ])
})

test("Vietnamese that is compared, matched or used as a type is not interface text", () => {
  assert.deepEqual(read('if (name === "Mới") go()'), [])
  assert.deepEqual(read('const found = line.includes("Hồi chiêu")'), [])
  assert.deepEqual(read('type Label = "Mới" | "Cũ"'), [])
  assert.deepEqual(read('const value = table["Giáp"]'), [])
})

test("a vi-only comment marks the Vietnamese of what follows as not interface text", () => {
  const source = `// vi-only: song titles keep their own names.
const SONGS = [{ title: "Vẫn Ở Đây" }]
const label = "Bài hát"`
  assert.deepEqual(read(source), [["Bài hát", null]])
})

test("words in markup are marked so the markup rule alone reports them", () => {
  const source = 'export const Title = () => <h1 title="Tiêu đề">Xin chào</h1>'
  assert.deepEqual(
    uiPhrases(source, "title.tsx").map(({ vietnamese, markup }) => [vietnamese, markup]),
    [
      ["Tiêu đề", true],
      ["Xin chào", true],
    ],
  )
  assert.equal(untranslated(source, "title.tsx").length, 0)
  assert.equal(untranslated(source, "title.tsx", true).length, 2)
})

test("each phrase carries its line", () => {
  assert.deepEqual(
    uiPhrases('const a = 1\nconst b = text("Đóng", "Close")', "lines.ts").map((phrase) => phrase.line),
    [2],
  )
})
