import assert from "node:assert/strict"
import { test } from "node:test"
import type { CommunityProfile } from "@aov/community-contracts"
import { channelLinkOf, isYouTubeChannel, lendingChannel, typedChannel } from "../src/lib/channel-links.ts"

const FACEBOOK = { platform: "FACEBOOK", url: "https://www.facebook.com/arenaofvalor" }
const CHANNEL = { platform: "YOUTUBE", url: "https://www.youtube.com/@ArenaofValor" }
const SECOND = { platform: "YOUTUBE", url: "https://www.youtube.com/@ArenaofValorEsports" }

const page = (kind: string, content: Record<string, unknown>) =>
  ({
    id: "page",
    code: "page",
    kind,
    content: { name: "Page", links: [FACEBOOK, CHANNEL], ...content },
  }) as never as CommunityProfile

test("links to a YouTube channel open in the site", () => {
  for (const url of [
    "https://www.youtube.com/@GarenaLienQuan",
    "https://m.youtube.com/@saigon.phantom/videos",
    "https://youtube.com/channel/UCgYkGvtBuY4onYm2Eh61zwQ",
    "https://www.youtube.com/c/LienQuanMobile",
    "https://www.youtube.com/user/garenavn",
    "https://www.youtube.com/teamflash",
    "https://www.youtube.com/@Li%C3%AAnQu%C3%A2n",
  ])
    assert.equal(isYouTubeChannel(url), true, url)
})

test("videos, playlists and other sites keep opening where they point", () => {
  for (const url of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/playlist?list=PL1",
    "https://www.youtube.com/channel/UC123",
    "https://www.youtube.com/",
    "https://www.facebook.com/@team",
    "https://youtube.com.example.org/@team",
    "javascript:alert(1)",
    "not a link",
  ])
    assert.equal(isYouTubeChannel(url), false, url)
})

test("a page's channel is the first of its links that names one", () => {
  assert.equal(channelLinkOf(page("ORGANIZATION", { links: [FACEBOOK, CHANNEL, SECOND] })), CHANNEL)
  assert.equal(channelLinkOf(page("ORGANIZATION", { links: [FACEBOOK] })), null)
  assert.equal(channelLinkOf(undefined), null)
})

test("a page without a picture takes its channel's", () => {
  for (const kind of ["ORGANIZATION", "PERSON", "TEAM"])
    assert.equal(lendingChannel(page(kind, {}), false), CHANNEL, kind)
  assert.equal(lendingChannel(page("ORGANIZATION", { links: [FACEBOOK] }), false), null)
})

test("a missing cover is only asked for where a cover is drawn", () => {
  const pictured = page("ORGANIZATION", { avatarUrl: "https://img.example/avatar.webp" })
  assert.equal(lendingChannel(pictured, false), null)
  assert.equal(lendingChannel(pictured, true), CHANNEL)
  const complete = page("ORGANIZATION", { avatarUrl: "https://img.example/a", coverUrl: "https://img.example/c" })
  assert.equal(lendingChannel(complete, true), null)
})

test("a player keeps the shirt and a circuit its mark", () => {
  assert.equal(lendingChannel(page("PLAYER", {}), true), null)
  assert.equal(lendingChannel(page("CIRCUIT", {}), true), null)
})

test("a channel is read from what people paste or type of it", () => {
  const url = "https://www.youtube.com/@kawhi"
  assert.deepEqual(typedChannel("@kawhi"), { url })
  assert.deepEqual(typedChannel(" www.youtube.com/@kawhi "), { url })
  assert.deepEqual(typedChannel("https://youtube.com/@kawhi?si=abc"), { url: "https://youtube.com/@kawhi?si=abc" })
})

test("the link of a video is told apart from one that names nothing on YouTube", () => {
  for (const link of ["https://youtu.be/dQw4w9WgXcQ", "youtube.com/watch?v=dQw4w9WgXcQ", "m.youtube.com/shorts/abc"])
    assert.deepEqual(typedChannel(link), { problem: "video" }, link)
  for (const link of ["kawhi", "https://www.facebook.com/kawhi", "@a"])
    assert.deepEqual(typedChannel(link), { problem: "other" }, link)
})

test("an empty field names no channel and has no problem yet", () => {
  assert.equal(typedChannel("  "), null)
})
