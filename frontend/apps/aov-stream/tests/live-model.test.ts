import assert from "node:assert/strict"
import { test } from "node:test"
import type { FeedVideo, LiveNow, LiveVideo, OfficialChannel } from "@aov/community-contracts"
import { guessedRegion, regionFor } from "../src/lib/home-region.ts"
import {
  asFeedVideo,
  homeFirst,
  liveOf,
  liveRow,
  officialRegions,
  regionsOf,
  withoutLiveWord,
} from "../src/lib/live-model.ts"

const live = (id: string, region: string | null, viewers = 1) =>
  ({ id, title: id, startsAt: null, viewers, channel: { id, region } }) as LiveVideo & { id: string }
const ended = (id: string, region: string | null) => live(id, region) as unknown as FeedVideo
const ids = (items: readonly { id: string | null }[]) => items.map(({ id }) => id)

test("the broadcasts of the reader's region come first, each side by viewers as the service has them", () => {
  const on = [live("th", "TH", 900), live("vn", "VN", 500), live("global", null, 300), live("vn2", "VN", 10)]
  assert.deepEqual(ids(homeFirst(on, "VN")), ["vn", "vn2", "th", "global"])
  assert.deepEqual(ids(homeFirst(on, "GLOBAL")), ["global", "th", "vn", "vn2"])
  assert.deepEqual(ids(homeFirst(on, null)), ids(on))
})

test("a broadcast two channels carry under one title does not stand beside itself", () => {
  const same = (id: string, region: string) => ({ ...live(id, region), title: "ANK vs FPL" })
  const on = [same("esports", "VN"), same("game", "VN"), live("th", "TH"), live("tw", "TW")]
  assert.deepEqual(ids(homeFirst(on, "VN")), ["esports", "th", "tw", "game"])
  assert.deepEqual(ids(homeFirst(on, "TW")), ["tw", "esports", "th", "game"])
})

test("a row with few broadcasts on goes on with the ones of the last day the reader has not seen", () => {
  const over = (id: string, region: string, hoursAgo: number) => ({
    ...ended(id, region),
    broadcast: null,
    durationSeconds: 7200,
    publishedAt: new Date(Date.parse("2026-12-26T05:00:00Z") - hoursAgo * 3_600_000).toISOString(),
  })
  const now: LiveNow = {
    live: [live("on", "TH")],
    upcoming: [],
    ended: [
      over("th", "TH", 1),
      over("begun", "VN", 2),
      over("seen", "VN", 3),
      over("vn", "VN", 9),
      over("old", "VN", 30),
    ],
    checkedAt: "2026-12-26T05:00:00Z",
  }
  const watched = new Map([
    ["begun", { second: 600 }],
    ["seen", { second: 0, done: true as const }],
  ])
  const row = liveRow(now, "VN", watched)
  assert.deepEqual([ids(row.live), ids(row.ended)], [["on"], ["vn", "begun", "th"]])

  const busy = liveRow({ ...now, live: Array.from({ length: 5 }, (_, at) => live(`on${at}`, "VN")) }, "VN", new Map())
  assert.deepEqual(ids(busy.ended), ["begun"])
  const full = liveRow({ ...now, live: Array.from({ length: 15 }, (_, at) => live(`on${at}`, "VN")) }, "VN", new Map())
  assert.deepEqual([full.live.length, full.ended.length], [12, 0])
})

test("a live title drops the word the mark on its picture says, and keeps one that belongs to it", () => {
  assert.equal(withoutLiveWord("TRỰC TIẾP: ANK GAMING vs FPT POLYTECHNIC"), "ANK GAMING vs FPT POLYTECHNIC")
  assert.equal(withoutLiveWord("LIVE：AIC 2026 四強賽"), "AIC 2026 四強賽")
  assert.equal(withoutLiveWord("𝐋𝐈𝐕𝐄 งานออฟไลน์ RoV"), "งานออฟไลน์ RoV")
  assert.equal(withoutLiveWord("Live 484: Kéo Rank"), "Live 484: Kéo Rank")
  assert.equal(withoutLiveWord("LIVE"), "LIVE")
})

test("the regions of the page are those with something on, due or recorded, and one narrows all three", () => {
  const now: LiveNow = {
    live: [live("a", "TH"), live("b", "VN")],
    upcoming: [live("c", "VN")],
    ended: [ended("d", null), ended("e", "VN")],
    checkedAt: "2026-12-26T05:00:00Z",
  }
  assert.deepEqual(regionsOf(now.live, now.upcoming, now.ended), ["VN", "TH", "GLOBAL"])
  const vietnam = liveOf(now, "VN")
  assert.deepEqual([ids(vietnam.live), ids(vietnam.upcoming), ids(vietnam.ended)], [["b"], ["c"], ["e"]])
  assert.equal(liveOf(now, null), now)
})

test("a reader without a region in the account is placed by the browser's language, then its clock, then the site", () => {
  assert.equal(guessedRegion(["en-US", "th-TH"], "Asia/Ho_Chi_Minh", "vi"), "TH")
  assert.equal(guessedRegion(["zh-HK"], "Asia/Taipei", "en"), "HK")
  assert.equal(guessedRegion(["zh-TW", "en"], "UTC", "en"), "TW")
  assert.equal(guessedRegion(["en-US"], "Asia/Jakarta", "vi"), "ID")
  // Windows gives Bangkok's zone to a computer in Vietnam whose region was never set.
  assert.equal(guessedRegion(["en-US"], "Asia/Bangkok", "vi"), "VN")
  assert.equal(guessedRegion(["en-US"], "America/New_York", "en"), null)
})

test("a region without a channel of its own reads the one it plays with, then the global one, then all", () => {
  const regions = ["VN", "TH", "TW", "GLOBAL"]
  assert.equal(regionFor("TH", regions), "TH")
  assert.equal(regionFor("HK", regions), "TW")
  assert.equal(regionFor("PH", regions), "GLOBAL")
  assert.equal(regionFor(null, regions), "GLOBAL")
  assert.equal(regionFor("PH", ["VN", "TH"]), null)
})

test("the reader's region leads the regions of the official channels and the global one ends them", () => {
  const channels = ["VN", "TH", "VN", null, "TW"].map((region) => ({ channel: { region } }) as OfficialChannel)
  assert.deepEqual(officialRegions(channels, "TW"), ["TW", "VN", "TH", "GLOBAL"])
  assert.deepEqual(officialRegions(channels, "PH"), ["VN", "TH", "TW", "GLOBAL"])
})

test("a broadcast opens on the watch page with its title, its channel and who follows it", () => {
  const video = asFeedVideo({ ...live("a", "VN", 42), startsAt: "2026-12-26T03:00:00Z" }, "LIVE")
  assert.equal(video.broadcast, "LIVE")
  assert.equal(video.viewCount, 42)
  assert.equal(video.publishedAt, "2026-12-26T03:00:00Z")
})
