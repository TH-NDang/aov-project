import assert from "node:assert/strict"
import { test } from "node:test"
import type { CollectionItem, CommunityPost, PageSlice } from "@aov/community-contracts"
import {
  collectionTotal,
  itemAfter,
  itemTile,
  movedItem,
  pastedLinks,
} from "../src/features/community/model/collection-model.ts"

const item = (id: string, more: Partial<CollectionItem> = {}) =>
  ({ id, kind: "IMAGE", post: null, url: `https://img.test/${id}.webp`, caption: null, ...more }) as CollectionItem
const ofPost = (post: Partial<CommunityPost>) =>
  item("p", { post: { post: { title: null, body: "", videoUrl: null, imageUrls: [], ...post } } } as never)
const pages = (...rows: string[][]) =>
  rows.map(
    (ids, page) => ({ items: ids.map((id) => item(id)), page, size: 2, totalElements: 5 }) as PageSlice<CollectionItem>,
  )
const ids = (slices: PageSlice<CollectionItem>[]) => slices.map(({ items }) => items.map(({ id }) => id))

test("a pasted text gives its links in order, each once, with what they are", () => {
  const text = `Xem nhé: https://youtu.be/dQw4w9WgXcQ,
    https://img.test/a.JPG?w=2 https://youtu.be/dQw4w9WgXcQ
    https://www.tiktok.com/@aov/video/1; https://cdn.test/clip.mp4 ftp://img.test/b.png`
  assert.deepEqual(pastedLinks(text), [
    { url: "https://youtu.be/dQw4w9WgXcQ", kind: "VIDEO", sure: true },
    { url: "https://img.test/a.JPG?w=2", kind: "IMAGE", sure: true },
    { url: "https://www.tiktok.com/@aov/video/1", kind: "VIDEO", sure: true },
    { url: "https://cdn.test/clip.mp4", kind: "VIDEO", sure: true },
  ])
})

test("an address that says neither is taken for a picture, and says it is a guess", () => {
  assert.deepEqual(pastedLinks("https://photos.test/abc"), [
    { url: "https://photos.test/abc", kind: "IMAGE", sure: false },
  ])
  assert.deepEqual(pastedLinks("chưa có link nào"), [])
})

test("a linked video shows its poster where the platform has one, and names the platform", () => {
  const youtube = itemTile(item("v", { kind: "VIDEO", url: "https://youtu.be/dQw4w9WgXcQ", caption: "Ván 7" }))
  assert.deepEqual([youtube.platform, youtube.words], ["YouTube", "Ván 7"])
  assert.match(youtube.picture!, /dQw4w9WgXcQ\/hqdefault/)
  const tiktok = itemTile(item("t", { kind: "VIDEO", url: "https://www.tiktok.com/@aov/video/1" }))
  assert.deepEqual(tiktok, { picture: null, words: "", platform: "TikTok" })
})

test("a post shows its first picture, else its video's poster, under its title or first line", () => {
  assert.deepEqual(itemTile(ofPost({ body: "Dòng đầu\nDòng sau", imageUrls: ["https://img.test/1.png"] })), {
    picture: "https://img.test/1.png",
    words: "Dòng đầu",
    platform: null,
  })
  const video = itemTile(ofPost({ title: "Tin nóng", body: "…", videoUrl: "https://youtu.be/dQw4w9WgXcQ" }))
  assert.match(video.picture!, /dQw4w9WgXcQ/)
  assert.equal(video.words, "Tin nóng")
  assert.equal(itemTile(ofPost({ body: "Chỉ có chữ" })).picture, null)
})

test("a moved item lands before another or at the end, and every page keeps its length", () => {
  const loaded = pages(["a", "b"], ["c", "d"], ["e"])
  assert.deepEqual(ids(movedItem(loaded, "d", "a")), [["d", "a"], ["b", "c"], ["e"]])
  assert.deepEqual(ids(movedItem(loaded, "a", null)), [["b", "c"], ["d", "e"], ["a"]])
  assert.deepEqual(ids(movedItem(loaded, "a", "a")), ids(loaded))
  assert.deepEqual(ids(movedItem(loaded, "gone", "a")), ids(loaded))
})

test("a place in the row is told as the item that then follows", () => {
  const row = ["a", "b", "c"].map((id) => ({ id }))
  assert.equal(itemAfter(row, 2, 0, false), "a")
  assert.equal(itemAfter(row, 0, 1, false), "c")
  assert.equal(itemAfter(row, 0, 2, false), null)
  assert.equal(itemAfter(row, 0, 2, true), undefined, "what follows the last loaded one is not known yet")
  assert.equal(itemAfter(row, 0, -1, false), undefined)
  assert.equal(itemAfter(row, 1, 1, false), undefined)
})

test("the total counts every kind", () => {
  assert.equal(collectionTotal({ counts: { posts: 2, videos: 3, images: 0 } }), 5)
})
