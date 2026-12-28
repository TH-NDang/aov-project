import test from "node:test"
import assert from "node:assert/strict"
import {
  caseAt,
  filmLength,
  neighbourCase,
  placeInFilm,
  readChapters,
  shownAt,
} from "../src/features/hero/model/skill-demo.ts"
import type { SkillDemo } from "../src/lib/skill-demos-api.ts"

const file = (extension: string) => ({
  assetId: extension,
  semanticType: "SKILL_DEMO",
  currentVersion: { versionId: "1", url: `https://img.example/a/1.${extension}` },
})
const words = (vi: string, en: string) => [
  { locale: "vi-VN", text: vi },
  { locale: "en-US", text: en },
]

const kit = ["a", "b", "c"]

const demo = (key: string, change: Partial<SkillDemo> = {}): SkillDemo => ({
  key,
  skillKey: key,
  durationSeconds: 10,
  video: file("mp4"),
  still: file("webp"),
  cases: [
    { at: 0, names: words("Trúng địch", "Hits an enemy"), moments: [], slow: [] },
    {
      at: 4,
      names: words("Qua tường", "Through a wall"),
      moments: [{ at: 5, until: 6, x: 40, y: 60, texts: words("Lướt", "Dash") }],
      slow: [{ from: 5.5, until: 7 }],
    },
  ],
  ...change,
})

test("the clips follow one another as one film, each starting where the one before ends", () => {
  const chapters = readChapters([demo("a"), demo("b", { durationSeconds: 5 }), demo("c")], kit, "vi-VN")
  assert.deepEqual(
    chapters.map((chapter) => chapter.start),
    [0, 10, 15],
  )
  assert.equal(filmLength(chapters), 25)
})

test("a clip without its files or its situations is left out and leaves no gap in the film", () => {
  const gone = { assetId: "gone", semanticType: "SKILL_DEMO" }
  const chapters = readChapters([demo("a", { video: gone }), demo("b", { cases: [] }), demo("c")], kit, "vi-VN")
  assert.deepEqual(
    chapters.map((chapter) => [chapter.key, chapter.start]),
    [["c", 0]],
  )
  assert.deepEqual(readChapters(undefined, kit, "vi-VN"), [])
})

test("a clip of an ability the hero does not have is left out, and a combo never is", () => {
  const chapters = readChapters([demo("gone"), demo("combo", { skillKey: null }), demo("a")], kit, "vi-VN")
  assert.deepEqual(
    chapters.map((chapter) => chapter.key),
    ["combo", "a"],
  )
})

test("the words are in the reader's language, and in English when theirs is missing", () => {
  assert.equal(readChapters([demo("a")], kit, "vi-VN")[0]?.cases[1]?.name, "Qua tường")
  assert.equal(readChapters([demo("a")], kit, "th-TH")[0]?.cases[1]?.moments[0]?.text, "Dash")
})

test("a second of the film is found in its clip, and one past either end stays inside the film", () => {
  const chapters = readChapters([demo("a"), demo("b")], kit, "vi-VN")
  assert.deepEqual(placeInFilm(chapters, 3), { chapter: 0, time: 3 })
  assert.deepEqual(placeInFilm(chapters, 10), { chapter: 1, time: 0 })
  assert.deepEqual(placeInFilm(chapters, 99), { chapter: 1, time: 10 })
  assert.deepEqual(placeInFilm(chapters, -1), { chapter: 0, time: 0 })
})

test("a situation runs until the next one starts, and the last one until the clip ends", () => {
  const [chapter] = readChapters([demo("a")], kit, "vi-VN")
  assert.ok(chapter)
  assert.deepEqual(
    chapter.cases.map((shown) => shown.until),
    [4, 10],
  )
  assert.equal(caseAt(chapter, 3.9), 0)
  assert.equal(caseAt(chapter, 4), 1)
})

test("what to notice shows only while it lasts, and so does the slow motion mark", () => {
  const [chapter] = readChapters([demo("a")], kit, "vi-VN")
  assert.ok(chapter)
  assert.deepEqual(shownAt(chapter, 4.9), { moments: [], slow: false })
  assert.deepEqual(shownAt(chapter, 5).moments[0]?.point, { x: 40, y: 60 })
  assert.deepEqual(shownAt(chapter, 6), { moments: [], slow: true })
})

test("something to notice without a point is a line rather than a spot", () => {
  const cases = [{ at: 0, names: [], moments: [{ at: 0, until: 1, texts: words("Hồi", "Heals") }], slow: [] }]
  assert.equal(readChapters([demo("a", { cases })], kit, "vi-VN")[0]?.cases[0]?.moments[0]?.point, null)
})

test("the next situation carries on into the next clip, and there is none past either end", () => {
  const chapters = readChapters([demo("a"), demo("b")], kit, "vi-VN")
  assert.deepEqual(neighbourCase(chapters, 0, 0, 1), { chapter: 0, time: 4 })
  assert.deepEqual(neighbourCase(chapters, 0, 1, 1), { chapter: 1, time: 0 })
  assert.deepEqual(neighbourCase(chapters, 1, 0, -1), { chapter: 0, time: 4 })
  assert.equal(neighbourCase(chapters, 0, 0, -1), null)
  assert.equal(neighbourCase(chapters, 1, 1, 1), null)
})
