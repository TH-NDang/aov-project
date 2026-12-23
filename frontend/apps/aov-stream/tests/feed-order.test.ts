import assert from "node:assert/strict"
import { test } from "node:test"
import type { ActivePage, FeedPost, FeedVideo } from "@aov/community-contracts"
import {
  feedParts,
  followedFirst,
  isNew,
  shortsFrom,
  videoParts,
  type FeedPart,
  type VideoPart,
} from "../src/features/community/model/feed-order.ts"

const video = (id: string, channel = id, official = false) =>
  ({ id, channel: { id: channel, official } }) as unknown as FeedVideo
const post = (id: string) => ({ post: { id } }) as unknown as FeedPost
const page = (id: string) => ({ id }) as ActivePage

const partNames = (parts: readonly (FeedPart | VideoPart)[]) =>
  parts.map((part) =>
    part.kind === "post"
      ? `post ${part.item.post.id}`
      : part.kind === "video"
        ? part.video.id
        : part.kind === "creators"
          ? `creators ${part.videos.map(({ id }) => id).join(",")}`
          : part.kind,
  )
const names = (pages: FeedVideo[][], options = { shorts: true, creators: true }) =>
  partNames(videoParts(pages, options))

test("the newest official video leads, then the Shorts, one video of each creator and every other one", () => {
  const first = [video("a1", "a"), video("o1", "o", true), video("a2", "a"), video("b1", "b"), video("o2", "o", true)]
  assert.deepEqual(names([first]), ["o1", "shorts", "creators a1,b1", "a2", "o2"])
})

test("a lone creator makes no part of their own", () => {
  assert.deepEqual(names([[video("o1", "o", true), video("a1", "a")]]), ["o1", "shorts", "a1"])
})

test("without an official video the newest one leads", () => {
  assert.deepEqual(names([[video("a1"), video("b1")]]), ["a1", "shorts", "b1"])
})

test("a later page adds its videos at the end, without those that moved down to it", () => {
  const first = [video("o1", "o", true), video("a1"), video("b1")]
  assert.deepEqual(names([first, [video("b1"), video("c1", "c", true)]]), ["o1", "shorts", "creators a1,b1", "c1"])
})

test("the feed about one subject keeps the order of its videos", () => {
  const first = [video("a1"), video("o1", "o", true), video("b1")]
  assert.deepEqual(names([first], { shorts: false, creators: false }), ["a1", "o1", "b1"])
})

test("nothing published leaves no parts", () => {
  assert.deepEqual(names([], { shorts: false, creators: true }), [])
})

const five = ["1", "2", "3", "4", "5"].map(post)

test("a part made of videos stands after every fourth post", () => {
  const parts = videoParts([[video("a1"), video("b1")]], { shorts: false, creators: false })
  assert.deepEqual(partNames(feedParts(five, false, parts)), ["post 1", "post 2", "post 3", "post 4", "a1", "post 5"])
})

test("the parts left over follow once the posts have ended", () => {
  const parts = videoParts([[video("a1"), video("b1")]], { shorts: false, creators: false })
  assert.deepEqual(partNames(feedParts([post("1")], true, parts)), ["post 1", "a1", "b1"])
  assert.deepEqual(partNames(feedParts([], true, parts)), ["a1", "b1"])
})

test("a post that a newer one pushed onto the next page is shown once", () => {
  assert.deepEqual(partNames(feedParts([post("1"), post("2"), post("1")], true, [])), ["post 1", "post 2"])
})

test("a page is ringed for a day after it posted", () => {
  const now = Date.parse("2026-12-24T12:00:00Z")
  assert.equal(isNew("2026-12-23T12:00:01Z", now), true)
  assert.equal(isNew("2026-12-23T12:00:00Z", now), false)
})

test("the pages a reader follows come first, each side in the order it came", () => {
  const pages = ["a", "b", "c", "d"].map(page)
  assert.deepEqual(
    followedFirst(pages, new Set(["d", "b"])).map(({ id }) => id),
    ["b", "d", "a", "c"],
  )
  assert.equal(followedFirst(pages, null), pages)
})

test("a Short the first page holds is watched in its place, with the newer ones before it", () => {
  const pages = [[video("1"), video("2")], [video("3")]]
  assert.deepEqual(
    shortsFrom(video("2"), pages).map(({ id }) => id),
    ["1", "2", "3"],
  )
})

test("an older Short leads the list and is not met in it again", () => {
  const pages = [[video("1"), video("2")], [video("3")]]
  assert.deepEqual(
    shortsFrom(video("3"), pages).map(({ id }) => id),
    ["3", "1", "2"],
  )
  assert.deepEqual(
    shortsFrom(video("9"), []).map(({ id }) => id),
    ["9"],
  )
})
