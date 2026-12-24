import assert from "node:assert/strict"
import { test } from "node:test"
import type { CommunityProfile, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { creatorsByNewest, officialChannels } from "../src/features/community/model/creator-model.ts"

const video = (id: string, publishedAt: string, broadcast: YouTubeVideo["broadcast"] = null) =>
  ({ id, title: id, publishedAt, broadcast, shortForm: false }) as YouTubeVideo
const creator = (name: string, ...videos: YouTubeVideo[]) => ({
  page: { id: name, code: name, kind: "PERSON", content: { name } } as CommunityProfile,
  channel: videos.length ? ({ id: name, videos } as YouTubeChannel) : undefined,
})

test("each channel stands once with its newest video, a live one first, then the latest to publish", () => {
  const { shown, quiet } = creatorsByNewest(
    [
      creator("old", video("o1", "2026-12-01T00:00:00Z")),
      creator("empty"),
      creator("new", video("n1", "2026-12-20T00:00:00Z"), video("n2", "2026-12-19T00:00:00Z")),
      creator("live", video("soon", "2026-12-24T00:00:00Z", "UPCOMING"), video("l1", "2026-12-10T00:00:00Z", "LIVE")),
      creator("announced", video("a1", "2026-12-24T00:00:00Z", "UPCOMING")),
    ],
    "vi-VN",
  )
  assert.deepEqual(
    shown.map(({ creator, video }) => [creator.page.id, video.id]),
    [
      ["live", "l1"],
      ["new", "n1"],
      ["old", "o1"],
    ],
  )
  assert.deepEqual(
    quiet.map(({ page }) => page.id),
    ["announced", "empty"],
  )
})

test("the official channels of the reader's region lead, then the most subscribed; a silent one is left out", () => {
  const now = Date.parse("2026-12-24T00:00:00Z")
  const official = (name: string, country: string, subscriberCount: number, publishedAt = "2026-12-20T00:00:00Z") => {
    const { page, channel } = creator(name, video(name, publishedAt))
    return {
      page: { ...page, content: { name, country } } as CommunityProfile,
      channel: { ...channel, subscriberCount } as YouTubeChannel,
    }
  }
  const channels = [
    official("global", "", 368_000),
    official("thailand", "TH", 3_920_000),
    official("game", "VN", 1_810_000),
    official("esports", "VN", 5_650_000),
    official("silent", "PK", 9_000_000, "2025-12-23T00:00:00Z"),
    creator("unread"),
  ]
  const listed = (home: string) =>
    officialChannels(channels, home, (country) => country ?? "", now).map(({ creator, lead }) => [
      creator.page.id,
      lead,
    ])

  assert.deepEqual(listed("VN"), [
    ["esports", true],
    ["game", true],
    ["thailand", false],
    ["global", false],
  ])
  assert.deepEqual(listed("JP")[0], ["esports", true])
  assert.equal(listed("JP").filter(([, lead]) => lead).length, 1)
})
