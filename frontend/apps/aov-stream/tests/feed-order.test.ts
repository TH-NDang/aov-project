import assert from "node:assert/strict"
import { test } from "node:test"
import type { ActivePage, FeedPost, FeedVideo } from "@aov/community-contracts"
import {
  creatorsNewest,
  feedEntries,
  isNew,
  pagesRow,
  shortsFrom,
  withRows,
  type FeedPart,
} from "../src/features/community/model/feed-order.ts"

const video = (id: string, channel = id) => ({ id, channel: { id: channel } }) as unknown as FeedVideo
const post = (id: string) => ({ post: { id } }) as unknown as FeedPost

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
    return ["creators", "shorts", "regions"].map((row) => parts.indexOf(row))
  }
  assert.deepEqual(places(feedEntries(posts(9), true, [videos])), [2, 5, 9])
  assert.deepEqual(places(feedEntries([], true, [[..."abcdefghi"].map((id) => video(id))])), [2, 5, 9])
})

test("rows the feed is too short for end it, in their order", () => {
  assert.deepEqual(names(withRows(feedEntries(posts(2), true, []))), [
    ...["post 1", "post 2"],
    ...["creators", "shorts", "regions"],
  ])
  assert.deepEqual(names(withRows([])), ["creators", "shorts", "regions"])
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

const NOW = Date.parse("2026-12-24T12:00:00Z")
/** A page of the row: `ago` is how many hours it last posted before now. */
const page = (id: string, region: string | null, ago: number, official = false) =>
  ({ id, region, official, latestAt: new Date(NOW - ago * 3_600_000).toISOString() }) as ActivePage
const PAGES = [
  page("creator vn", "VN", 1),
  page("creator th", "TH", 0.5),
  page("official th", "TH", 0.2, true),
  page("official vn", "VN", 30, true),
  page("old vn", "VN", 48),
  page("official global", null, 2, true),
]
const row = (more: Partial<Parameters<typeof pagesRow>[1]> = {}, pages = PAGES) =>
  pagesRow(pages, { home: "VN", followed: null, seen: new Map(), live: new Set(), now: NOW, ...more })
const order = (...args: Parameters<typeof row>) => row(...args).map(({ page }) => page.id)

test("the official channels of the reader's region lead the row, then its creators, then the other regions", () => {
  assert.deepEqual(order(), ["official vn", "creator vn", "old vn", "official th", "creator th", "official global"])
  assert.deepEqual(order({ home: "TH" }).slice(0, 2), ["official th", "creator th"])
  // A country without channels of its own reads those of the region it plays with, or else the global one.
  assert.equal(order({ home: "JP" })[0], "official global")
})

test("a page the reader follows comes before all others until they have caught up with it", () => {
  const followed = new Set(["creator th"])
  assert.equal(order({ followed })[0], "creator th")
  const seen = new Map([["creator th", NOW]])
  assert.equal(order({ followed, seen }).at(-1), "creator th")
  // It comes back once it has put out something newer.
  assert.equal(order({ followed, seen: new Map([["creator th", NOW - 3_600_000]]) })[0], "creator th")
})

test("a page that is live leads its group, also when the reader has caught up with it", () => {
  const live = new Set(["old vn"])
  assert.deepEqual(order({ live }).slice(0, 3), ["official vn", "old vn", "creator vn"])
  const [, second] = row({ live, seen: new Map([["old vn", NOW]]) })
  assert.deepEqual([second!.page.id, second!.live, second!.fresh], ["old vn", true, true])
})

test("only a page with something from the last day that the reader has not seen is ringed", () => {
  const ringed = (more?: Parameters<typeof row>[0]) => row(more).flatMap(({ page, fresh }) => (fresh ? [page.id] : []))
  assert.deepEqual(ringed(), ["creator vn", "official th", "creator th", "official global"])
  assert.deepEqual(ringed({ seen: new Map(PAGES.slice(0, 3).map(({ id }) => [id, NOW])) }), ["official global"])
})

test("the row holds a few dozen pages, the ones that matter to the reader", () => {
  const many = Array.from({ length: 40 }, (_, at) => page(`th ${at}`, "TH", at / 10))
  const ids = order({}, [...many, page("creator vn", "VN", 20)])
  assert.equal(ids.length, 24)
  assert.equal(ids[0], "creator vn")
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
