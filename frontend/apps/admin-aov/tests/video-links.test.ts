import assert from "node:assert/strict"
import { test } from "node:test"
import type { DocumentView, GameContent, YouTubeOrigins } from "@aov/community-contracts"
import { writeSeriesVideo } from "../src/features/esports/data/series-video"
import {
  officialChannelLinks,
  otherVideoProblem,
  othersAfterMain,
  sameVideo,
  videoOrigin,
  withMainVideo,
} from "../src/features/esports/model/video-links"

const official = "https://www.youtube.com/watch?v=IHQBJayxnLM"
const restream = "https://www.youtube.com/watch?v=UhKWKEWq03c"

test("two links of one YouTube video are the same video whatever their form", () => {
  assert.equal(sameVideo(official, "https://youtu.be/IHQBJayxnLM?t=120"), true)
  assert.equal(sameVideo(official, restream), false)
  assert.equal(sameVideo("https://v.huya.com/play/1.html", "https://v.huya.com/play/1.html"), true)
  assert.equal(sameVideo(official, ""), false)
})

test("the main video a new one replaces stays among the other videos under the channel's name", () => {
  const content = { sourceUrl: restream, otherVideos: [{ url: official, label: "Garena" }] }

  assert.deepEqual(othersAfterMain(content, official, true, "BLV Thanh Tùng"), [
    { url: restream, label: "BLV Thanh Tùng" },
  ])
  assert.deepEqual(othersAfterMain(content, official, false), [])
})

test("a link written again keeps the other videos as they are", () => {
  const content = { sourceUrl: official, otherVideos: [{ url: restream, label: null }] }

  assert.equal(withMainVideo(content, "https://youtu.be/IHQBJayxnLM", { label: "x" }).otherVideos, content.otherVideos)
  assert.equal("otherVideos" in withMainVideo({ sourceUrl: official }, restream, null), false)
})

test("another video is refused when it repeats the main one or another, or the list is full", () => {
  const others = [{ url: restream, label: null }]

  assert.equal(otherVideoProblem("youtube.com/x", "", official, others), "Link cần bắt đầu bằng https:// hoặc http://.")
  assert.equal(otherVideoProblem("https://youtu.be/IHQBJayxnLM", "", official, others), "Đây là video chính.")
  assert.equal(
    otherVideoProblem("https://youtu.be/UhKWKEWq03c", "", official, others),
    "Video này đã có trong danh sách.",
  )
  const full = Array.from({ length: 10 }, (_, index) => ({ url: `https://a.vn/${index}`, label: null }))
  assert.equal(otherVideoProblem("https://b.vn/", "", official, full), "Tối đa 10 video khác.")
  assert.equal(otherVideoProblem("https://b.vn/", "BLV", official, others), null)
})

test("a video is official when its channel is one the tournament links", () => {
  const origins: YouTubeOrigins = {
    videos: [
      { id: "IHQBJayxnLM", title: "RPL", channelId: "UCy19QXxbCHh8qVVCbuGk-ig", channelTitle: "Garena RoV Thailand" },
      { id: "UhKWKEWq03c", title: "RPL", channelId: "UCother", channelTitle: "BLV" },
    ],
    channels: [{ url: "https://www.youtube.com/@garenarovthai", id: "UCy19QXxbCHh8qVVCbuGk-ig", title: null }],
  }

  assert.equal(videoOrigin(origins, official)?.official, true)
  assert.deepEqual(videoOrigin(origins, restream), { channelId: "UCother", channelTitle: "BLV", official: false })
  assert.equal(videoOrigin({ ...origins, channels: [] }, official)?.official, null)
  assert.equal(videoOrigin(origins, "https://youtu.be/aaaaaaaaaaa"), null)
})

test("only channel links of the tournament and its organizer are compared, each once", () => {
  const channel = "https://www.youtube.com/@LienQuanMobileSportsGarena"

  assert.deepEqual(
    officialChannelLinks([{ url: channel }, { url: official }, { url: "https://facebook.com/lqm" }], undefined, [
      { url: ` ${channel}` },
    ]),
    [channel],
  )
})

test("a match video written over every game keeps the video each game had among its other videos", async () => {
  const games = [
    { id: "g1", version: 1, content: { number: 1, sourceUrl: restream } },
    { id: "g2", version: 1, content: { number: 2, sourceUrl: official } },
  ] as DocumentView<GameContent>[]
  const contents = new Map(games.map((entry) => [entry.id, entry.content]))
  const of = (entry: DocumentView<GameContent>) => ({
    save: async (change: (content: GameContent) => GameContent) => {
      contents.set(entry.id, change(contents.get(entry.id)!))
      return true
    },
  })

  assert.deepEqual(await writeSeriesVideo(of, games, official, "gắn video", { label: "BLV" }), {
    written: 1,
    total: 1,
  })
  assert.deepEqual(contents.get("g1")!.otherVideos, [{ url: restream, label: "BLV" }])
  assert.equal(contents.get("g2")!.otherVideos, undefined)
})
