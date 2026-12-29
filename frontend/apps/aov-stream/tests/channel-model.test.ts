import assert from "node:assert/strict"
import { test } from "node:test"
import type { LiveNow, YouTubeVideo } from "@aov/community-contracts"
import {
  channelVideos,
  compactCount,
  ownBroadcasts,
  shortsLead,
  splitShorts,
  videoLength,
} from "../src/features/community/model/channel-model.ts"
import { channelVideo, uploadForm } from "../src/lib/channel-uploads.ts"

test("lengths read like a player's clock", () => {
  assert.equal(videoLength(45), "0:45")
  assert.equal(videoLength(754), "12:34")
  assert.equal(videoLength(3723), "1:02:03")
})

test("counts are shortened in the reader's language", () => {
  assert.equal(compactCount(1_530_000, "en-US"), "1.5M")
  assert.equal(compactCount(52_000, "en-US"), "52K")
  assert.match(compactCount(1_530_000, "vi-VN"), /^1,5\sTr$/)
})

const video = (id: string, shortForm = false): YouTubeVideo => ({
  id,
  title: id,
  publishedAt: "2026-11-25T12:00:00Z",
  durationSeconds: null,
  viewCount: null,
  broadcast: null,
  shortForm,
  streamed: false,
})

test("older parts add only the videos not shown yet, in order", () => {
  const merged = channelVideos(
    [video("a"), video("b")],
    [
      { videos: [video("a"), video("c")], nextPageToken: "x" },
      { videos: [video("c"), video("d")], nextPageToken: null },
    ],
  )
  assert.deepEqual(
    merged.map((item) => item.id),
    ["a", "b", "c", "d"],
  )
})

test("shorts stand apart from the other uploads", () => {
  const { videos, shorts } = splitShorts([video("a"), video("s", true), video("b")])
  assert.deepEqual(
    videos.map((item) => item.id),
    ["a", "b"],
  )
  assert.deepEqual(
    shorts.map((item) => item.id),
    ["s"],
  )
})

test("an upload stands in one list: Shorts, broadcasts or videos", () => {
  assert.equal(uploadForm(video("a")), "VIDEO")
  assert.equal(uploadForm(video("a", true)), "SHORT")
  assert.equal(uploadForm({ ...video("a"), streamed: true }), "LIVE")
  assert.equal(uploadForm({ ...video("a"), broadcast: "LIVE" }), "LIVE")
  // A Short that premiered is a Short all the same.
  assert.equal(uploadForm({ ...video("a", true), streamed: true }), "SHORT")
})

test("an upload is known to the video pages with the channel it came from", () => {
  const channel = {
    id: "UC1",
    name: "RoV",
    avatarUrl: null,
    url: "https://www.youtube.com/channel/UC1",
    official: true,
    pageId: "p1",
    pageCode: "rov",
    region: "TH",
  }
  const known = channelVideo({ ...video("a", true), viewCount: 12 }, channel)
  assert.equal(known.form, "SHORT")
  assert.equal(known.viewCount, 12)
  assert.equal(known.channel, channel)
  assert.deepEqual(known.subjects, [])
})

test("Shorts lead the page of a channel that has not made a video for weeks", () => {
  const at = (publishedAt: string) => [{ publishedAt }]
  assert.equal(shortsLead(at("2026-10-20T00:00:00Z"), at("2026-12-28T00:00:00Z")), true)
  assert.equal(shortsLead(at("2026-12-20T00:00:00Z"), at("2026-12-28T00:00:00Z")), false)
  assert.equal(shortsLead(at("2026-12-28T00:00:00Z"), at("2026-10-20T00:00:00Z")), false)
  assert.equal(shortsLead([], at("2026-12-28T00:00:00Z")), false)
  assert.equal(shortsLead(at("2026-12-28T00:00:00Z"), []), false)
})

test("a page shows its own channel's broadcasts, but not the one it announced by hand", () => {
  const broadcast = (id: string, pageId: string) => ({ id, channel: { pageId } })
  const now = {
    live: [broadcast("one", "p1"), broadcast("two", "p1"), broadcast("three", "p2")],
    upcoming: [broadcast("four", "p1"), broadcast("five", "p2")],
    ended: [],
  } as unknown as LiveNow
  const ids = (page: Parameters<typeof ownBroadcasts>[1]) => {
    const own = ownBroadcasts(now, page)
    return [own.live.map(({ id }) => id), own.upcoming.map(({ id }) => id)]
  }
  assert.deepEqual(ids({ id: "p1", live: null }), [["one", "two"], ["four"]])
  const live = { url: "https://www.youtube.com/watch?v=two" } as NonNullable<
    Parameters<typeof ownBroadcasts>[1]["live"]
  >
  assert.deepEqual(ids({ id: "p1", live }), [["one"], ["four"]])
  assert.deepEqual(ownBroadcasts(undefined, { id: "p1", live: null }), { live: [], upcoming: [] })
})
