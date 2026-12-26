import assert from "node:assert/strict"
import { test } from "node:test"
import {
  addLine,
  applyEdits,
  changeDub,
  changeProject,
  confirmLine,
  mergeWithNext,
  removeLine,
  retime,
  splitLine,
  writeLine,
} from "../src/model/edits.ts"
import type { Step } from "../src/model/edits.ts"
import type { Project } from "../src/model/project.ts"
import { project } from "./fixtures/project.ts"

const done = (before: Project, step: Step | null) => applyEdits(before, step!.forth)
const undone = (before: Project, step: Step | null) => applyEdits(done(before, step), step!.back)

test("a line is split at the moment, its words shared out by time", () => {
  const { lines } = done(project(), splitLine(project(), "a", 1))
  assert.deepEqual(
    lines.slice(0, 2).map(({ start, end, text }) => [start, end, text]),
    [
      [0, 1, "một hai"],
      [1, 2, "ba bốn"],
    ],
  )
})

test("a line is not split so near its edge that nothing is left", () => {
  assert.equal(splitLine(project(), "a", 0.1), null)
})

test("a merged line takes the words of both in every language and gives up its old voice", () => {
  const merged = done(project(), mergeWithNext(project(), "a"))
  assert.deepEqual(merged.lines[0], {
    id: "a",
    start: 0,
    end: 5,
    text: "một hai ba bốn năm sáu",
    heard: false,
    unsure: [],
  })
  assert.equal(merged.dubs.en!.a!.text, "one two five")
  assert.equal(merged.dubs.en!.a!.take, "")
})

const guessed = () => {
  const one = project()
  one.lines[0]!.unsure = ["ba"]
  one.lines[1]!.unsure = ["sáu"]
  return one
}

test("guessed words stay with the part of a line they are in", () => {
  const { lines } = done(guessed(), splitLine(guessed(), "a", 1))
  assert.deepEqual([lines[0]!.unsure, lines[1]!.unsure], [[], ["ba"]])
  assert.deepEqual(done(guessed(), mergeWithNext(guessed(), "a")).lines[0]!.unsure, ["ba", "sáu"])
})

test("guessed words are settled by writing the line over or by saying they are right", () => {
  assert.deepEqual(done(guessed(), writeLine(guessed(), "a", "một hai bà bốn")).lines[0]!.unsure, [])
  const settled = done(guessed(), confirmLine(guessed(), "a"))
  assert.deepEqual([settled.lines[0]!.unsure, settled.lines[0]!.text], [[], "một hai ba bốn"])
  assert.deepEqual(undone(guessed(), confirmLine(guessed(), "a")).lines, guessed().lines)
})

test("the last line has none to merge with", () => {
  assert.equal(mergeWithNext(project(), "c"), null)
})

for (const [name, step] of Object.entries({
  split: splitLine(project(), "a", 1),
  merge: mergeWithNext(project(), "a"),
  removal: removeLine(project(), "b"),
  "new line": addLine(project(), 9),
  "new time": retime(project(), "b", 3.5, 5),
  "new words": writeLine(project(), "a", "khác"),
  "new translation": changeDub(project(), "en", "a", { text: "other" }),
  "new languages": changeProject(project(), { targets: ["en", "th"] }),
})) {
  test(`taking back a ${name} brings the project back`, () => {
    const back = undone(project(), step)
    assert.deepEqual(back.lines, project().lines)
    assert.deepEqual(back.targets, project().targets)
    assert.equal(back.dubs.en!.a!.text, "one two")
    assert.equal(back.dubs.en!.a!.take, "t1")
  })
}

test("a line that is moved keeps its length and stops at its neighbour", () => {
  const moved = done(project(), retime(project(), "b", 5, 7)).lines[1]!
  assert.deepEqual([moved.start, moved.end], [4, 6])
})

test("a line that is stretched stops at its neighbours", () => {
  const stretched = done(project(), retime(project(), "b", 1, 5)).lines[1]!
  assert.deepEqual([stretched.start, stretched.end], [2, 5])
})

test("a new line fits into the silence it is put in", () => {
  const lines = done(project(), addLine(project(), 5.2)).lines
  assert.deepEqual([lines[2]!.start, lines[2]!.end], [5.2, 6])
})

test("no new line fits where there is no silence", () => {
  assert.equal(addLine(project(), 5.9), null)
})

test("a translation written by hand counts as one of the words as they are now", () => {
  const changed = done(project(), changeDub(project(), "en", "c", { text: "seven" }))
  assert.equal(changed.dubs.en!.c!.of, "bảy")
})
