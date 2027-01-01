import assert from "node:assert/strict"
import { test } from "node:test"
import { applyEdits, changeDub, changeVoice, type Step } from "../src/model/edits.ts"
import type { Job, Project } from "../src/model/project.ts"
import { leftToSay, versionsOf, voiceKey, voicesToMake } from "../src/model/voices.ts"
import { job, project, take } from "./fixtures/project.ts"

const LIGHT = { engine: "light", speaker: "hai-dang" } as const
const CLONE = { engine: "clone", speaker: "hai-dang" } as const

/** Both lines in the voice in use, and the first of them in a ready voice too, which needed its shorter text. */
const two = () => {
  const one = project()
  one.dubs.en!.a!.takes!.push({ ...take("t3", "one", 2), ...LIGHT }, { ...take("t4", "one", 1), ...LIGHT })
  return one
}
const done = (before: Project, ...steps: Step[]) => steps.reduce((now, step) => applyEdits(now, step.forth), before)
const a = (one: Project) => one.dubs.en!.a!

test("every voice there is stands in the list, with how much it has said", () => {
  const list = versionsOf(two(), "en", [])
  assert.deepEqual(
    list.map(({ key, inUse, said, takes }) => [key, inUse, said, takes.map((one) => one?.id)]),
    [
      ["clone", true, 2, ["t1", "t2", undefined]],
      ["light", false, 1, ["t4", undefined, undefined]],
    ],
  )
})

test("a voice that is only being made stands there too", () => {
  const list = versionsOf(project(), "en", [job({ engine: "near", lines: ["a"] })])
  assert.deepEqual(
    list.map(({ key, job }) => [key, job?.id]),
    [
      ["clone", undefined],
      ["near", "j"],
    ],
  )
})

test("the ready voices of Vietnamese are told apart, those of other languages are not", () => {
  const said = [
    { ...take("t1", "một"), engine: "light" as const, speaker: "truc-ly" as const },
    { ...take("t2", "một"), engine: "light" as const, speaker: "minh-triet" as const },
  ]
  const dubs = { a: { text: "một", mood: "clear" as const, of: "one", take: "t1", takes: said } }
  const keys = (lang: "vi" | "en") =>
    versionsOf(project({ ...LIGHT, speaker: "truc-ly", dubs: { [lang]: dubs } }), lang, []).map(({ key }) => key)
  assert.deepEqual(keys("vi"), ["light:minh-triet", "light:truc-ly"])
  assert.deepEqual(keys("en"), ["light"])
})

test("another voice takes over every line it has said, with the text it says", () => {
  const changed = done(two(), changeVoice(two(), "en", LIGHT))
  assert.deepEqual([a(changed).take, a(changed).text, a(changed).other], ["t4", "one", "one two"])
  assert.equal(changed.dubs.en!.b!.take, "t2")
  assert.deepEqual(leftToSay(changed, "en", LIGHT), ["b"])
})

test("going back to a voice brings back all it had", () => {
  const step = changeVoice(two(), "en", LIGHT)
  const back = applyEdits(done(two(), step), step.back)
  assert.deepEqual([a(back).take, a(back).text, a(back).other], ["t1", "one two", "one"])
  assert.deepEqual(back.voices.en, CLONE)
})

test("a line picked from another voice stays so, there and back", () => {
  const picked = done(two(), changeDub(two(), "en", "a", { take: "t3" }))
  assert.deepEqual(a(picked).picks, { clone: "t3" })
  const there = done(picked, changeVoice(picked, "en", LIGHT))
  assert.equal(a(there).take, "t4")
  assert.equal(a(done(there, changeVoice(there, "en", CLONE))).take, "t3")
})

test("a pick that is taken back leaves nothing behind", () => {
  const step = changeDub(two(), "en", "a", { take: "t3" })
  const back = applyEdits(done(two(), step), step.back)
  assert.equal(a(back).take, "t1")
  assert.equal(versionsOf(back, "en", [])[0]!.takes[0]!.id, "t1")
})

test("the finished files know which voice they are in", () => {
  const made = { en: { at: 1, old: false, files: [] } }
  const step = changeVoice(project({ exports: made }), "en", LIGHT)
  assert.equal(done(project({ exports: made }), step).exports.en!.voice, "clone")
})

const toMake = (one: Project, lang: "vi" | "en" = "en", jobs: Job[] = []) =>
  voicesToMake(undefined, one, lang, versionsOf(one, lang, jobs)).map((voice) => voiceKey(voice, lang))

test("only voices with something left to say can be added, another one before the one in use", () => {
  assert.deepEqual(toMake(two()), ["near", "light"])
  assert.deepEqual(toMake(two(), "en", [job({ engine: "near" })]), ["light"])
  const edited = done(two(), changeDub(two(), "en", "b", { text: "more" }))
  assert.deepEqual(toMake(edited), ["near", "light", "clone"])
})

test("as long as nothing was said, the voice of the video stands first", () => {
  assert.equal(toMake(project({ ...LIGHT, speaker: "truc-ly" }), "vi")[0], "light:truc-ly")
})
