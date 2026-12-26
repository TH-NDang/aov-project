import assert from "node:assert/strict"
import { test } from "node:test"
import { releaseMoment, splitAtRelease, stageVideos, videoMoment } from "../src/lib/patch-video-timeline.ts"

const video = (id: string, publishedAt: string | null, publishedOn: string | null = null) => ({
  id,
  publishedAt,
  publishedOn,
})

test("a day-only release starts at midnight on its market's clock, an exact one at its moment", () => {
  assert.equal(
    releaseMoment({ region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveOn: "2026-11-26" }),
    Date.parse("2026-11-25T17:00:00Z"),
  )
  assert.equal(
    releaseMoment({ region: "TW", timeZone: "Asia/Taipei", effectiveAt: "2026-09-23T00:00:00Z" }),
    Date.parse("2026-09-23T00:00:00Z"),
  )
  assert.equal(releaseMoment(undefined), null)
})

test("videos are ordered oldest first and split where the release falls", () => {
  const release = Date.parse("2026-11-17T00:00:00+07:00")
  const { ordered, firstAfter } = splitAtRelease(
    [
      video("review", "2026-11-19T05:00:00Z"),
      video("preview", "2026-11-08T05:00:00Z"),
      video("dated", null, "2026-11-17"),
      video("undated", null),
    ],
    release,
  )
  assert.deepEqual(
    ordered.map((entry) => entry.id),
    ["preview", "dated", "review", "undated"],
  )
  assert.equal(firstAfter, 1)
  assert.equal(videoMoment(video("dated", null, "2026-11-17")), Date.parse("2026-11-17T05:00:00Z"))
  assert.equal(splitAtRelease([video("a", "2026-11-08T05:00:00Z")], release).firstAfter, 1)
  assert.equal(splitAtRelease([video("a", "2026-11-08T05:00:00Z")], null).firstAfter, -1)
})

const about = (id: string, subjectKind: "PATCH" | "HERO", purpose: string) => ({ id, subjectKind, purpose })
const staged = (stage: ReturnType<typeof stageVideos<ReturnType<typeof about>>>) =>
  stage && {
    lead: stage.lead.id,
    beside: stage.beside.map(({ id }) => id),
    rest: stage.rest.map(({ id }) => id),
    gate: stage.gate,
    before: stage.before.map(({ id }) => id),
  }

test("the video about the whole patch leads its side of the release, the others follow newest first", () => {
  const videos = [
    about("preview", "PATCH", "PATCH_PREVIEW"),
    about("hero-before", "HERO", "CHANGE_REVIEW"),
    about("review", "PATCH", "PATCH_REVIEW"),
    about("hero-after", "HERO", "CHANGE_REVIEW"),
  ]
  assert.deepEqual(staged(stageVideos(videos, 2)), {
    lead: "review",
    beside: ["hero-after"],
    rest: [],
    gate: "between",
    before: ["hero-before", "preview"],
  })
})

test("a patch with videos on one side of its release puts the gate over them, or none without a release", () => {
  const videos = ["a", "b", "c", "d", "e", "f"].map((id) => about(id, "HERO", "CHANGE_REVIEW"))
  const all = { lead: "f", beside: ["e", "d", "c", "b"], rest: ["a"], before: [] }
  assert.deepEqual(staged(stageVideos(videos, 6)), { ...all, gate: "above" })
  assert.deepEqual(staged(stageVideos(videos, 0)), { ...all, gate: null })
  assert.deepEqual(staged(stageVideos(videos, -1)), { ...all, gate: null })
  assert.equal(stageVideos([], -1), null)
})
