import assert from "node:assert/strict"
import { test } from "node:test"
import { presentJumps } from "../src/features/hero/model/hero-sections.ts"

const page =
  (...ids: string[]) =>
  (id: string) =>
    ids.includes(id)

test("the jumps follow the page's order whatever order the parts arrived in", () => {
  const jumps = presentJumps(page("hero-videos", "wiki-hero-skins", "wiki-kit-title", "wiki-hero-builds"))
  assert.deepEqual(
    jumps.map((jump) => jump.id),
    ["wiki-kit-title", "wiki-hero-builds", "wiki-hero-skins", "hero-videos"],
  )
})

test("a part the page does not have gets no jump", () => {
  const jumps = presentJumps(page("wiki-kit-title", "hero-videos", "wiki-hero-overview"))
  assert.deepEqual(
    jumps.map((jump) => jump.id),
    ["wiki-kit-title", "hero-videos"],
  )
})

test("a page without any of the main parts has no jumps", () => {
  assert.deepEqual(presentJumps(page()), [])
})
