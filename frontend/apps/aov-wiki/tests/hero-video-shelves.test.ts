import assert from "node:assert/strict"
import test from "node:test"
import type { LibraryVideo } from "../../../packages/ui/src/lib/video-library.ts"
import { filledShelves, heroShelves } from "../src/features/hero/model/hero-video-shelves.ts"

const video = (id: string, category: LibraryVideo["category"] = "HIGHLIGHT") => ({ id, category }) as LibraryVideo
const list = (items: LibraryVideo[], totalElements = items.length) => ({ items, totalElements })

test("spotlights lead the guides, and a video shows on one shelf only", () => {
  const shelves = heroShelves(
    {
      shorts: list([video("s1")]),
      videos: list([video("new"), video("g1", "GUIDE"), video("h1", "HERO")]),
      spotlights: list([video("h1", "HERO")]),
      guides: list([video("g1", "GUIDE"), video("g2", "GUIDE")]),
      views: list([]),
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
      videos: list([video("v1"), video("h1", "HERO"), video("p1", "PLAYER_VIEW")], 15),
      spotlights: list([video("h1", "HERO")], 2),
      guides: list([], 0),
      views: list([video("p1", "PLAYER_VIEW")], 5),
    },
    3,
  )
  assert.deepEqual(shelves.counts, { GUIDES: 2, VIEWS: 5, SHORTS: 30, MORE: 8, WIKI: 3, OLD: 0 })
  assert.equal(shelves.total, 48)
})

test("old spotlights and guides have a shelf of their own and are never the spotlight", () => {
  const old = new Set(["h-old", "g-old"])
  const library = {
    shorts: list([]),
    videos: list([video("v1"), video("h-new", "HERO")], 6),
    spotlights: list([video("h-new", "HERO"), video("h-old", "HERO")]),
    guides: list([video("g-old", "GUIDE")], 2),
    views: list([]),
  }
  const shelves = heroShelves(library, 0, (row) => old.has(row.id))
  assert.deepEqual(
    shelves.guides.map((row) => row.id),
    ["h-new"],
  )
  assert.deepEqual(
    shelves.old.map((row) => row.id),
    ["h-old", "g-old"],
  )
  // The guide the list left out is older than the ones it shows, so it counts with them.
  assert.deepEqual(shelves.counts, { GUIDES: 1, VIEWS: 0, SHORTS: 0, MORE: 2, WIKI: 0, OLD: 3 })
  assert.equal(shelves.total, 6)
  assert.equal(shelves.spotlight?.id, "h-new")
  assert.equal(heroShelves(library, 0, () => true).spotlight, null)
})

test("nothing read yet counts nothing", () => {
  const shelves = heroShelves(undefined, 2)
  assert.deepEqual(shelves.counts, { GUIDES: 0, VIEWS: 0, SHORTS: 0, MORE: 0, WIKI: 2, OLD: 0 })
  assert.equal(shelves.spotlight, null)
})

test("the section opens on the first shelf that holds something", () => {
  assert.deepEqual(filledShelves({ GUIDES: 0, VIEWS: 0, SHORTS: 4, MORE: 0, WIKI: 2, OLD: 0 }), ["SHORTS", "WIKI"])
})
