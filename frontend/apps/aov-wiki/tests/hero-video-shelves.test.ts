import assert from "node:assert/strict"
import test from "node:test"
import type { LibraryVideo } from "../../../packages/ui/src/lib/video-library.ts"
import { filledShelves, heroShelves, isTikTokTip } from "../src/features/hero/model/hero-video-shelves.ts"

const video = (id: string, category: LibraryVideo["category"] = "HIGHLIGHT") => ({ id, category }) as LibraryVideo
const list = (items: LibraryVideo[], totalElements = items.length) => ({ items, totalElements })

test("spotlights lead the guides, and a video shows on one shelf only", () => {
  const shelves = heroShelves(
    {
      shorts: list([video("s1")]),
      videos: list([video("new"), video("g1", "GUIDE"), video("h1", "HERO")]),
      spotlights: list([video("h1", "HERO")]),
      guides: list([video("g1", "GUIDE"), video("g2", "GUIDE")]),
    },
    0,
  )
  assert.deepEqual(
    shelves.guides.map((row) => row.id),
    ["h1", "g1", "g2"],
  )
  assert.deepEqual(
    shelves.more.map((row) => row.id),
    ["new"],
  )
  assert.equal(shelves.spotlight?.id, "h1")
})

test("a shelf counts every video of its kind, not only the newest it shows", () => {
  const shelves = heroShelves(
    {
      shorts: list([video("s1"), video("s2")], 30),
      videos: list([video("v1"), video("h1", "HERO")], 15),
      spotlights: list([video("h1", "HERO")], 2),
      guides: list([], 0),
    },
    3,
  )
  assert.deepEqual(shelves.counts, { GUIDES: 2, TIPS: 0, SHORTS: 30, MORE: 13, WIKI: 3 })
  assert.equal(shelves.total, 48)
})

test("nothing read yet counts nothing", () => {
  const shelves = heroShelves(undefined, 2)
  assert.deepEqual(shelves.counts, { GUIDES: 0, TIPS: 0, SHORTS: 0, MORE: 0, WIKI: 2 })
  assert.equal(shelves.spotlight, null)
})

test("the section opens on the first shelf that holds something", () => {
  assert.deepEqual(filledShelves({ GUIDES: 0, TIPS: 0, SHORTS: 4, MORE: 0, WIKI: 2 }), ["SHORTS", "WIKI"])
  assert.deepEqual(filledShelves({ GUIDES: 3, TIPS: 5, SHORTS: 0, MORE: 0, WIKI: 0 }), ["GUIDES", "TIPS"])
})

test("creators' tips are a shelf of their own, long videos apart from Shorts", () => {
  const tip = (id: string, form: LibraryVideo["form"]) => ({ id, form, category: "GUIDE" }) as LibraryVideo
  const shelves = heroShelves(
    {
      shorts: list([]),
      videos: list([]),
      spotlights: list([]),
      guides: list([]),
      tips: list([tip("t1", "VIDEO"), tip("t2", "SHORT"), tip("t3", "VIDEO")], 40),
    },
    0,
  )
  assert.deepEqual(
    shelves.tips.map((row) => row.id),
    ["t1", "t3"],
  )
  assert.deepEqual(
    shelves.tipShorts.map((row) => row.id),
    ["t2"],
  )
  // Only the tips the page read: no other page lists the rest.
  assert.equal(shelves.counts.TIPS, 3)
  assert.equal(shelves.total, 3)
})

test("TikTok guides pasted for the hero count with the tips, other TikTok videos stay Wiki picks", () => {
  assert.equal(isTikTokTip({ provider: "TIKTOK", purpose: "GUIDE_BASIC" }), true)
  assert.equal(isTikTokTip({ provider: "TIKTOK", purpose: "GUIDE_ADVANCED" }), true)
  assert.equal(isTikTokTip({ provider: "TIKTOK", purpose: "SKIN_SHOWCASE" }), false)
  assert.equal(isTikTokTip({ provider: "YOUTUBE", purpose: "GUIDE_BASIC" }), false)
  const shelves = heroShelves(undefined, 1, 2)
  assert.deepEqual(shelves.counts, { GUIDES: 0, TIPS: 2, SHORTS: 0, MORE: 0, WIKI: 1 })
  assert.equal(shelves.total, 3)
})
