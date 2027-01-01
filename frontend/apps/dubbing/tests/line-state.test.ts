import assert from "node:assert/strict"
import { test } from "node:test"
import { isRough, leftToDo, lineState, voicedCount } from "../src/model/line-state.ts"
import type { Dub, Job } from "../src/model/project.ts"
import { job, project, take } from "./fixtures/project.ts"

const first = (change: Dub, jobs: Job[] = []) => {
  const one = project()
  one.dubs.en!.a = { ...one.dubs.en!.a, ...change }
  return lineState(one, "en", 0, jobs)
}

test("a line said as it is written is ready", () => {
  assert.equal(first({}).kind, "ready")
})

test("a line without a translation says so", () => {
  assert.equal(first({ text: "" }).kind, "untranslated")
})

test("a translation of other words is out of date", () => {
  assert.equal(first({ of: "chữ cũ" }).kind, "outdated")
})

test("a voice that says other words is an old one", () => {
  assert.equal(first({ text: "one two three" }).kind, "changed")
})

test("a voice in another mood is an old one", () => {
  assert.equal(first({ mood: "calm" }).kind, "changed")
})

test("a voice the video no longer uses is an old one", () => {
  assert.equal(lineState(project({ engine: "light" }), "en", 0, []).kind, "changed")
})

test("another ready voice of Vietnamese makes the old ones out of date, and only those", () => {
  const says = (lang: "vi" | "en") => {
    const said = { ...take("t1", "một"), engine: "light" as const, speaker: "truc-ly" as const }
    const dub = { text: "một", mood: "clear" as const, of: "một hai ba bốn", take: "t1", takes: [said] }
    return project({ engine: "light", targets: [lang], dubs: { [lang]: { a: dub } } })
  }
  assert.equal(lineState(says("vi"), "vi", 0, []).kind, "changed")
  assert.equal(lineState({ ...says("vi"), speaker: "truc-ly" }, "vi", 0, []).kind, "ready")
  assert.equal(lineState(says("en"), "en", 0, []).kind, "ready")
})

test("a voice a little too long tells how much faster it is played", () => {
  assert.deepEqual(first({ takes: [take("t1", "one two", 3.456)] }), { kind: "fast", percent: 20 })
})

test("a voice far too long tells how many seconds are cut", () => {
  assert.deepEqual(first({ takes: [take("t1", "one two", 5)] }), { kind: "over", seconds: 1.1 })
})

test("the line being said is being made and the ones after it wait", () => {
  const jobs = [job({ lines: ["a", "b"], line: "a" })]
  assert.equal(lineState(project(), "en", 0, jobs).kind, "making")
  assert.equal(lineState(project(), "en", 1, jobs).kind, "waiting")
})

test("another voice being made beside this one leaves the lines as they are", () => {
  const jobs = [job({ lines: ["a", "b"], line: "a", engine: "light" })]
  assert.equal(lineState(project(), "en", 0, jobs).kind, "ready")
})

test("a take of another voice is an old one until a person picks it", () => {
  const other = { ...take("t9", "one two"), engine: "light" as const }
  assert.equal(first({ takes: [other], take: "t9" }).kind, "changed")
  assert.equal(first({ takes: [other], take: "t9", picks: { clone: "t9" } }).kind, "ready")
})

test("a line the work under way has said already is ready again", () => {
  assert.equal(lineState(project(), "en", 0, [job({ lines: ["a", "b"], line: "b" })]).kind, "ready")
})

test("work that failed holds no line back", () => {
  assert.equal(first({}, [job({ lines: ["a"], state: "failed" })]).kind, "ready")
})

test("what is left is translated first, then said", () => {
  const one = project()
  one.dubs.en!.b!.text = "changed by hand"
  assert.deepEqual(leftToDo(one, "en", []), { translate: ["c"], speak: ["b", "c"] })
})

test("the lines with a voice are counted by language", () => {
  assert.equal(voicedCount(project(), "en"), 2)
  assert.equal(voicedCount(project(), "th"), 0)
})

test("lines are rough until Claude or a person has worked on one", () => {
  const heard = project()
  heard.lines = heard.lines.map((line) => ({ ...line, heard: true }))
  assert.equal(isRough(heard), false)
  assert.equal(isRough({ ...heard, dubs: {} }), true)
  assert.equal(isRough({ ...heard, dubs: {}, lines: [] }), false)
  const [first, ...rest] = heard.lines
  assert.equal(isRough({ ...heard, dubs: {}, lines: [{ ...first!, heard: false }, ...rest] }), false)
})
