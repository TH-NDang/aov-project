import assert from "node:assert/strict"
import { test } from "node:test"
import type { CommunityProfile, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { channelGroups, type ListedChannel } from "../src/features/community/model/creator-model.ts"

const video = (id: string, publishedAt: string, broadcast: YouTubeVideo["broadcast"] = null) =>
  ({ id, title: id, publishedAt, broadcast, shortForm: false }) as YouTubeVideo
const creator = (name: string, ...videos: YouTubeVideo[]) => ({
  page: { id: name, code: name, kind: "PERSON", content: { name } } as CommunityProfile,
  channel: videos.length ? ({ id: name, videos } as YouTubeChannel) : undefined,
})

const NOW = Date.parse("2026-12-24T00:00:00Z")
type Sample = ReturnType<typeof creator>
const official = (name: string, country: string, subscriberCount: number, publishedAt = "2026-12-20T00:00:00Z") => {
  const { page, channel } = creator(name, video(name, publishedAt))
  return {
    page: { ...page, content: { name, country } } as CommunityProfile,
    channel: { ...channel, subscriberCount } as YouTubeChannel,
  }
}
const groups = (
  { organizers = [], creators = [] }: { organizers?: Sample[]; creators?: Sample[] },
  { home = "VN", followed = [] }: { home?: string; followed?: string[] } = {},
) =>
  channelGroups(
    { organizers, creators },
    { followed: new Set(followed), home, regionOf: (country) => country ?? "", locale: "vi-VN", now: NOW },
  )
const ids = (channels: readonly ListedChannel<Sample>[]) => channels.map(({ creator }) => creator.page.id)

const CREATORS = [
  creator("old", video("o1", "2026-12-01T00:00:00Z")),
  creator("empty"),
  creator("new", ...["n1", "n2", "n3", "n4"].map((id, at) => video(id, `2026-12-${20 - at}T00:00:00Z`))),
  creator("live", video("soon", "2026-12-24T00:00:00Z", "UPCOMING"), video("l1", "2026-12-10T00:00:00Z", "LIVE")),
  creator("announced", video("a1", "2026-12-24T00:00:00Z", "UPCOMING")),
]
const ORGANIZERS = [
  official("global", "", 368_000),
  official("thailand", "TH", 3_920_000),
  official("game", "VN", 1_810_000),
  official("esports", "VN", 5_650_000),
  official("silent", "PK", 9_000_000, "2025-12-23T00:00:00Z"),
  creator("unread"),
]

test("a creator stands with their three newest videos, a live one first, then the latest to publish", () => {
  const { creators, quiet } = groups({ creators: CREATORS })
  assert.deepEqual(
    creators.map(({ creator, videos }) => [creator.page.id, ...videos.map(({ id }) => id)]),
    [
      ["live", "l1"],
      ["new", "n1", "n2", "n3"],
      ["old", "o1"],
    ],
  )
  assert.deepEqual(
    quiet.map(({ page }) => page.id),
    ["announced", "empty"],
  )
})

test("the official channels of the reader's region lead, then the most subscribed; a silent one is left out", () => {
  assert.deepEqual(ids(groups({ organizers: ORGANIZERS }).official), ["esports", "game", "thailand", "global"])
  assert.equal(ids(groups({ organizers: ORGANIZERS }, { home: "TH" }).official)[0], "thailand")
})

test("a channel the reader follows stands in their own group alone", () => {
  const { following, official, creators } = groups(
    { organizers: ORGANIZERS, creators: CREATORS },
    { followed: ["old", "game", "empty"] },
  )
  assert.deepEqual(ids(following), ["game", "old"])
  assert.equal(ids(official).includes("game"), false)
  assert.deepEqual(ids(creators), ["live", "new"])
})
