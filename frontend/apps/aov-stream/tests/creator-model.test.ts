import assert from "node:assert/strict"
import { test } from "node:test"
import type { CommunityProfile, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { channelList, type ChannelOrder, type ListedChannel } from "../src/features/community/model/creator-model.ts"

const NOW = Date.parse("2026-12-24T00:00:00Z")
const HOUR = 3_600_000
const DAY = 24 * HOUR
const video = (id: string, age: number, viewCount: number, broadcast: YouTubeVideo["broadcast"] = null) =>
  ({
    id,
    title: id,
    publishedAt: new Date(NOW - age).toISOString(),
    viewCount,
    broadcast,
    shortForm: false,
  }) as YouTubeVideo
const channel = (name: string, subscriberCount: number, ...videos: YouTubeVideo[]) => ({
  page: { id: name, code: name, kind: "PERSON", content: { name } } as CommunityProfile,
  channel: videos.length ? ({ id: name, subscriberCount, videos } as YouTubeChannel) : undefined,
})
type Sample = ReturnType<typeof channel>

const list = (
  { organizers = [], people = [] }: { organizers?: Sample[]; people?: Sample[] },
  order: ChannelOrder,
  followed: string[] = [],
) => channelList({ organizers, people }, { order, followed: new Set(followed), locale: "vi-VN", now: NOW })
const ids = (channels: readonly ListedChannel<Sample>[]) => channels.map(({ creator }) => creator.page.id)

/** Watched a lot this week, by few subscribers. */
const RISING = channel("rising", 100_000, video("r1", 2 * DAY, 400_000), video("r2", 3 * DAY, 500_000))
/** Many subscribers of whom few still watch, with one video from an hour ago. */
const FADED = channel(
  "faded",
  1_800_000,
  video("f1", HOUR, 100),
  video("f2", 2 * DAY, 3_000),
  video("f3", 9 * DAY, 4_000),
)
/** Watched steadily by many, nothing out this week. */
const STEADY = channel("steady", 900_000, video("s1", 8 * DAY, 80_000), video("s2", 10 * DAY, 90_000))
const CREATORS = [FADED, STEADY, RISING]
const OFFICIAL = channel("official", 300_000, video("o1", 5 * DAY, 5_000))

test("the hottest order goes by the views of the videos of the last seven days", () => {
  const { others } = list({ organizers: [OFFICIAL], people: CREATORS }, "hot")
  assert.deepEqual(ids(others), ["rising", "official", "faded", "steady"])
  assert.deepEqual(
    others.map(({ weekViews }) => weekViews),
    [900_000, 5_000, 3_100, 0],
  )
})

test("the newest order puts a live channel first, then the last to post", () => {
  const live = channel("live", 10, video("soon", 0, 0, "UPCOMING"), video("l1", 6 * DAY, 50, "LIVE"))
  const { others } = list({ organizers: [OFFICIAL], people: [...CREATORS, live] }, "new")
  assert.deepEqual(ids(others), ["live", "faded", "rising", "official", "steady"])
  assert.deepEqual(
    others[0]!.videos.map(({ id }) => id),
    ["l1"],
  )
})

test("the trusted order puts official channels first, then those many follow and still watch", () => {
  const { others } = list({ organizers: [OFFICIAL], people: CREATORS }, "trusted")
  assert.deepEqual(ids(others), ["official", "steady", "rising", "faded"])
})

test("a video of the last day does not count for the views a video usually gets", () => {
  const usual = (sample: Sample) => list({ people: [sample] }, "trusted").others[0]!.usualViews
  assert.equal(usual(FADED), 4_000)
  assert.equal(usual(channel("first", 10, video("x", HOUR, 70))), 70)
})

test("a card shows three videos in the order of the list", () => {
  const sample = channel(
    "one",
    1,
    video("today", HOUR, 10),
    video("week", 3 * DAY, 200),
    video("old", 20 * DAY, 9_000),
    video("older", 30 * DAY, 50),
  )
  const shown = (order: ChannelOrder) => list({ people: [sample] }, order).others[0]!.videos.map(({ id }) => id)
  assert.deepEqual(shown("hot"), ["week", "today", "old"])
  assert.deepEqual(shown("new"), ["today", "week", "old"])
  assert.deepEqual(shown("trusted"), ["old", "week", "older"])
})

test("the channels the reader follows stand apart from the others, in the same order", () => {
  const { following, others } = list({ organizers: [OFFICIAL], people: CREATORS }, "hot", ["steady", "official"])
  assert.deepEqual(ids(following), ["official", "steady"])
  assert.deepEqual(ids(others), ["rising", "faded"])
})

test("a channel silent for half a year rests, apart from those to watch, the last to fall silent first", () => {
  const year = channel("year", 5, video("y", 366 * DAY, 9_000_000))
  const half = channel("half", 5, video("h", 180 * DAY, 9_000_000))
  const almost = channel("almost", 5, video("a", 179 * DAY, 1))
  const { others, resting } = list({ people: [year, half, almost] }, "trusted", ["year"])
  assert.deepEqual(ids(others), ["almost"])
  assert.deepEqual(
    resting.map(({ creator, activity }) => [creator.page.id, activity.state]),
    [
      ["half", "quiet"],
      ["year", "stopped"],
    ],
  )
})

test("a card shows no video about another game", () => {
  const other = { ...video("fifa", HOUR, 900_000), otherGame: true }
  const { others } = list({ people: [channel("one", 1, other, video("ours", DAY, 10))] }, "hot")
  assert.deepEqual(
    others[0]!.videos.map(({ id }) => id),
    ["ours"],
  )
  assert.equal(others[0]!.weekViews, 10)
})

test("an official channel silent for a year is left out, a creator with nothing to watch stands by name", () => {
  const silent = channel("silent", 9_000_000, video("z", 366 * DAY, 1_000_000))
  const announced = channel("announced", 1, video("a", 0, 0, "UPCOMING"))
  const { others, quiet } = list(
    { organizers: [silent, channel("unread", 0)], people: [channel("empty", 0), announced] },
    "trusted",
  )
  assert.deepEqual(ids(others), [])
  assert.deepEqual(
    quiet.map(({ page }) => page.id),
    ["announced", "empty"],
  )
})
