import assert from "node:assert/strict"
import { test } from "node:test"
import type { FeedVideo, LiveNow, LiveVideo, OfficialChannel } from "@aov/community-contracts"
import { guessedRegion, regionFor } from "../src/lib/home-region.ts"
import {
  asFeedVideo,
  homeFirst,
  liveOf,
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
