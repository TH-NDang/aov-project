import assert from "node:assert/strict"
import { test } from "node:test"
import type { ActivePage, FeedPost, FeedVideo } from "@aov/community-contracts"
import {
  creatorsNewest,
  feedEntries,
  followedFirst,
  isNew,
  shortsFrom,
  withRows,
  type FeedPart,
} from "../src/features/community/model/feed-order.ts"

const video = (id: string, channel = id) => ({ id, channel: { id: channel } }) as unknown as FeedVideo
const post = (id: string) => ({ post: { id } }) as unknown as FeedPost
const page = (id: string) => ({ id }) as ActivePage

const names = (parts: readonly FeedPart[]) =>
  parts.map((part) =>
    part.kind === "post" ? `post ${part.item.post.id}` : part.kind === "video" ? part.video.id : part.row,
  )
const posts = (count: number) => Array.from({ length: count }, (_, at) => post(String(at + 1)))
const videos = [video("a"), video("b"), video("c")]

test("a video stands after every fourth post, so many posts never push them all to the end", () => {
  assert.deepEqual(names(feedEntries(posts(9), false, [videos])), [
    ...["post 1", "post 2", "post 3", "post 4", "a"],
    ...["post 5", "post 6", "post 7", "post 8", "b", "post 9"],
  ])
})

test("the videos left over follow once the posts have ended, and a day without posts is theirs", () => {
  assert.deepEqual(names(feedEntries(posts(1), true, [videos])), ["post 1", "a", "b", "c"])
  assert.deepEqual(names(feedEntries([], true, [videos])), ["a", "b", "c"])
  assert.deepEqual(names(feedEntries([], false, [videos])), [])
})

test("a video of the rows above the list is not in it again", () => {
  assert.deepEqual(names(feedEntries(posts(4), true, [videos], new Set(["a"]))), [
    ...["post 1", "post 2", "post 3", "post 4", "b", "c"],
  ])
})

test("a post or a video that a newer one pushed onto the next page is shown once", () => {
  assert.deepEqual(names(feedEntries([post("1"), post("2"), post("1")], true, [])), ["post 1", "post 2"])
  assert.deepEqual(
    names(
      feedEntries([], true, [
        [video("a"), video("b")],
        [video("b"), video("c")],
      ]),
    ),
    ["a", "b", "c"],
  )
})

test("each row keeps its place under the same number of entries, whatever they are", () => {
  const places = (entries: ReturnType<typeof feedEntries>) => {
    const parts = names(withRows(entries))
    return ["topics", "creators", "shorts", "regions"].map((row) => parts.indexOf(row))
  }
  assert.deepEqual(places(feedEntries(posts(9), true, [videos])), [1, 3, 6, 10])
  assert.deepEqual(places(feedEntries([], true, [[..."abcdefghi"].map((id) => video(id))])), [1, 3, 6, 10])
})

test("rows the feed is too short for end it, in their order", () => {
  assert.deepEqual(names(withRows(feedEntries(posts(2), true, []))), [
    ...["post 1", "topics", "post 2"],
    ...["creators", "shorts", "regions"],
  ])
  assert.deepEqual(names(withRows([])), ["topics", "creators", "shorts", "regions"])
  assert.deepEqual(names(withRows(feedEntries(posts(2), true, []), [[1, "shorts"]])), ["post 1", "shorts", "post 2"])
})

test("each creator is shown once, by the video they put out last, twelve of them at most", () => {
  const uploads = ["a", "b", "a", "c"].map((channel, at) => video(`${channel}${at}`, channel))
  assert.deepEqual(
    creatorsNewest(uploads).map(({ id }) => id),
    ["a0", "b1", "c3"],
  )
  assert.equal(creatorsNewest([..."abcdefghijklmno"].map((channel) => video(channel, channel))).length, 12)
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
