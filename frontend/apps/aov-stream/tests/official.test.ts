import assert from "node:assert/strict"
import { test } from "node:test"
import type { CommunityProfile } from "@aov/community-contracts"
import { officialOf } from "../src/lib/official.ts"

const page = (kind: CommunityProfile["kind"], { represented = false, official = false } = {}) =>
  ({
    kind,
    represented,
    content: { name: "x", links: [{ label: "YouTube", url: "https://www.youtube.com/@x", official }] },
  }) as Pick<CommunityProfile, "kind" | "represented" | "content">

test("an organization with a channel of its own is an official channel, whoever keeps its page", () => {
  assert.equal(officialOf(page("ORGANIZATION", { official: true })), "CHANNEL")
  assert.equal(officialOf(page("ORGANIZATION", { official: true, represented: true })), "CHANNEL")
})

test("other pages are official through a verified representative, not through a channel they link to", () => {
  assert.equal(officialOf(page("TEAM", { official: true })), null)
  assert.equal(officialOf(page("TEAM", { represented: true })), "PAGE")
  assert.equal(officialOf(page("ORGANIZATION")), null)
  assert.equal(officialOf(page("ORGANIZATION", { represented: true })), "PAGE")
  assert.equal(officialOf(page("CIRCUIT", { represented: true })), null)
})

test("a page with nothing written on it yet has no mark", () => {
  assert.equal(officialOf({ kind: "ORGANIZATION", represented: false, content: null }), null)
})
