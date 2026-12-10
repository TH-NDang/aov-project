import assert from "node:assert/strict"
import test from "node:test"
import type { LibraryCategoryRow, LibraryVideo } from "../../../packages/ui/src/lib/video-library.ts"
import { freshShelves, freshShorts } from "../src/features/videos/fresh-shelves.ts"

const now = Date.parse("2026-12-09T12:00:00Z")
const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString()
const video = (id: string, category: LibraryVideo["category"], days: number) =>
  ({ id, category, publishedAt: daysAgo(days) }) as LibraryVideo
const row = (category: LibraryVideo["category"], videos: LibraryVideo[]): LibraryCategoryRow => ({
  category,
  total: videos.length,
  videos,
})

test("a shelf keeps only the videos still news for its category", () => {
  const shelves = freshShelves([row("UPDATE", [video("patch", "UPDATE", 80), video("old patch", "UPDATE", 150)])], now)
  assert.deepEqual(
    shelves[0]?.videos.map((item) => item.id),
    ["patch"],
  )
})

test("a category with nothing recent leaves the shelves", () => {
  const shelves = freshShelves(
    [row("HERO", [video("spotlight", "HERO", 500)]), row("SKIN", [video("skin", "SKIN", 3)])],
    now,
  )
  assert.deepEqual(
    shelves.map((shelf) => shelf.category),
    ["SKIN"],
  )
})

test("shelves follow the order of the category chips, not the order they came in", () => {
  const shelves = freshShelves(
    [row("LORE", [video("story", "LORE", 3)]), row("HIGHLIGHT", [video("play", "HIGHLIGHT", 3)])],
    now,
  )
  assert.deepEqual(
    shelves.map((shelf) => shelf.category),
    ["HIGHLIGHT", "LORE"],
  )
})

test("shelves with a video this month lead the quieter ones", () => {
  const shelves = freshShelves(
    [
      row("GUIDE", [video("guide", "GUIDE", 70)]),
      row("HIGHLIGHT", [video("play", "HIGHLIGHT", 50)]),
      row("ESPORTS", [video("match", "ESPORTS", 2)]),
    ],
    now,
  )
  assert.deepEqual(
    shelves.map((shelf) => shelf.category),
    ["ESPORTS", "HIGHLIGHT", "GUIDE"],
  )
})

test("the start of the library shows the Shorts of the last month", () => {
  assert.deepEqual(
    freshShorts([video("new", "OTHER", 2), video("old", "OTHER", 45)], now).map((item) => item.id),
    ["new"],
  )
})
