import assert from "node:assert/strict"
import { test } from "node:test"
import { isFolded, pointsOf, runsOf } from "../src/features/modes/map/map-prose.ts"

const strong = (text: string) =>
  runsOf(text)
    .filter((run) => run.strong)
    .map((run) => run.text)

test("a text is read a line a point, without its dashes", () => {
  assert.deepEqual(pointsOf("- Một.\n\n- Hai."), [
    { label: null, text: "Một." },
    { label: null, text: "Hai." },
  ])
  assert.deepEqual(pointsOf(null), [])
})

test("the name before a colon stands apart, a sentence with a colon does not", () => {
  assert.deepEqual(pointsOf("Trụ đề kháng: Giảm 60% sát thương."), [
    { label: "Trụ đề kháng", text: "Giảm 60% sát thương." },
  ])
  const long = "Mọi thành viên phe hạ gục đều có thể nhặt và nhận: miễn tử"
  assert.deepEqual(pointsOf(long), [{ label: null, text: long }])
})

test("a long line is read as its sentences, and a decimal point ends none", () => {
  const [first, second] = [
    "Choáng trụ trong 2.5 giây rồi đi tiếp vào trong nhà chính của phe địch.",
    "Sau đó " + "a".repeat(70) + ".",
  ]
  assert.deepEqual(
    pointsOf(`${first} ${second}`).map(({ text }) => text),
    [first, second],
  )
})

test("the numbers of a text stand out with their unit", () => {
  assert.deepEqual(strong("Giảm 60% sát thương, kéo dài 5 giây, tối đa 2.5 giây."), ["60%", "5 giây", "2.5 giây"])
  assert.deepEqual(strong("Gây 40-96 sát thương, +150 giáp ở phút thứ 20, từ phút 4"), [
    "40-96",
    "+150",
    "phút thứ 20",
    "phút 4",
  ])
  assert.equal(
    runsOf("Phe hạ được 50 vàng.")
      .map((run) => run.text)
      .join(""),
    "Phe hạ được 50 vàng.",
  )
})

test("the first part is open, a long one after it waits folded and a short one does not", () => {
  const long = pointsOf("a".repeat(118))
  assert.equal(isFolded(long, 0), false)
  assert.equal(isFolded(long, 1), true)
  assert.equal(isFolded(pointsOf("Hạ giúp toàn đội nhận vàng."), 1), false)
})
