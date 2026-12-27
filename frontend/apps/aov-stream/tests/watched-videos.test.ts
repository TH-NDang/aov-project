import assert from "node:assert/strict"
import { test } from "node:test"
import type { FeedVideo } from "@aov/community-contracts"
import {
  progressOf,
  readWatched,
  watchedPlaces,
  watchedVideos,
  withWatched,
  type WatchedVideos,
} from "../src/lib/watched-videos.ts"

const HOUR = 3600
const END = "2026-12-26T05:00:00Z"
const NONE: WatchedVideos = new Map()

const recording = (id: string, durationSeconds: number | null = 2 * HOUR) =>
  ({ id, broadcast: null, durationSeconds, publishedAt: END }) as FeedVideo
const on = (id: string) => ({ ...recording(id, null), broadcast: "LIVE" }) as FeedVideo
const at = (second: number | null, more: object = {}) => ({ second, played: 600, now: Date.parse(END), ...more })
const watched = (video: FeedVideo, ...args: Parameters<typeof at>) => withWatched(NONE, video, at(...args)) ?? NONE

test("a video goes on from where it was left, and one left in its first seconds starts afresh", () => {
  const video = recording("a")
  assert.deepEqual(progressOf(watched(video, 1800.6), video), { second: 1800, part: 0.25 })
  assert.equal(withWatched(NONE, video, at(20)), null)
  assert.equal(withWatched(NONE, video, at(null)), null)
  assert.equal(progressOf(NONE, video), null)
})

test("a video seen to its end stays so, and one with little left counts as seen", () => {
  const video = recording("a")
  assert.equal(progressOf(watched(video, 2 * HOUR - 200), video)?.part, 1)
  assert.notEqual(progressOf(watched(video, 2 * HOUR - 400), video)?.part, 1)
  // A short video has a shorter end.
  assert.notEqual(progressOf(watched(recording("b", 600), 500), recording("b", 600))?.part, 1)

  const seen = watched(video, 2 * HOUR, { ended: true })
  const again = withWatched(seen, video, at(900))!
  assert.deepEqual(progressOf(again, video), { second: 0, part: 1 })
})

test("an advertisement before a video that goes on does not lose its place", () => {
  const video = recording("a")
  assert.equal(withWatched(watched(video, 3000), video, at(12)), null)
})

test("a broadcast followed while it was on goes on in its recording from the moment it was left", () => {
  const left = withWatched(NONE, on("a"), at(6548, { now: Date.parse(END) - HOUR * 1000 }))!
  assert.equal(progressOf(left, on("a")), null)
  assert.deepEqual(progressOf(left, recording("a")), { second: HOUR, part: 0.5 })

  const stayed = withWatched(NONE, on("a"), at(6548, { now: Date.parse(END) - 60_000 }))!
  assert.equal(progressOf(stayed, recording("a"))?.part, 1)
  // A look at it is not watching it.
  assert.equal(withWatched(NONE, on("a"), at(6548, { played: 60 })), null)
})

test("what is remembered is read back, without what cannot be read, and the oldest goes first", () => {
  const kept = withWatched(watched(recording("a"), 100), recording("b"), at(200, { ended: true }))!
  assert.deepEqual(readWatched(JSON.stringify([...kept])), kept)
  assert.deepEqual([...readWatched('[["a",{"second":-1}],["b",{"second":40}],3,["c"]]')], [["b", { second: 40 }]])
  assert.equal(readWatched("{").size, 0)
  assert.equal(readWatched(null).size, 0)

  let many = NONE
  for (let i = 0; i < 305; i++) many = withWatched(many, recording(`v${i}`), at(60))!
  assert.deepEqual([many.size, many.has("v4"), many.has("v5")], [300, false, true])
})

test("an account's videos are the service's, with what this page noted since, and leave with it", () => {
  const place = (id: string, second: number, more: object = {}) => ({
    ...{ id, second, leftAt: null, done: false, seenAt: "2026-12-26T04:00:00Z" },
    ...more,
  })
  const places = [place("late", 90), place("live", 0, { leftAt: END }), place("seen", 0, { done: true })]
  assert.deepEqual(
    [...watchedPlaces(places)],
    [
      ["seen", { second: 0, done: true }],
      ["live", { second: 0, leftAt: Date.parse(END) }],
      ["late", { second: 90 }],
    ],
  )

  watchedVideos.keep(recording("guest"), at(60))
  watchedVideos.turnTo("account")
  assert.equal(watchedVideos.all().has("guest"), false)
  watchedVideos.keep(recording("late"), at(400))
  watchedVideos.take([...places, place("here", 50, { seenAt: "2026-12-26T06:00:00Z" })])
  assert.deepEqual([...watchedVideos.all().keys()], ["here", "seen", "live", "late"])
  assert.deepEqual(watchedVideos.all().get("late"), { second: 400 })
  watchedVideos.forget("late")
  assert.equal(watchedVideos.all().has("late"), false)

  watchedVideos.turnTo("guest")
  watchedVideos.take(places)
  assert.equal(watchedVideos.all().has("seen"), false)
})
