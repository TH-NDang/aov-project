import assert from "node:assert/strict"
import { test } from "node:test"
import type { PublicationOverview } from "../src/features/publishing/api/publication-overview"
import { standing } from "../src/lib/version-writes"

const patch = (id: string, rulesetOrdinal: number, rulesetId = "rules") => ({ id, rulesetId, rulesetOrdinal })
const patches = {
  markets: [{ code: "VN", currentReleaseId: "release" }],
  releases: [{ id: "release", variantId: "playing" }],
  variants: [patch("testing", 3), patch("playing", 2), patch("before", 1), patch("elsewhere", 9, "other")],
} as unknown as PublicationOverview

/** A published version, later in time the higher its number is. */
const version = (number: number, effectiveFromPatchVariantId: string | null, rulesetId = "rules") => ({
  id: `${number}`,
  rulesetId,
  state: "PUBLISHED",
  publishedAt: `2026-12-0${number}T00:00:00Z`,
  publicationSequence: number,
  effectiveFromPatchVariantId,
})
const draft = (id: string, rulesetId = "rules") => ({
  ...version(9, null, rulesetId),
  id,
  state: "DRAFT",
  publishedAt: null,
  publicationSequence: null,
})
const chosen = (...versions: ReturnType<typeof version>[]) => standing(versions, patches).published.id

test("a change is made from what readers have, not from the patch on the test server", () => {
  assert.equal(chosen(version(3, "testing"), version(2, "playing"), version(1, null)), "2")
})

test("of one patch the version published last stands", () => {
  assert.equal(chosen(version(2, "playing"), version(3, "playing")), "3")
})

test("an older patch corrected afterwards does not stand in for the one in play", () => {
  assert.equal(chosen(version(3, "before"), version(2, "playing")), "2")
})

test("an entry only the coming patch brings is changed there", () => {
  assert.equal(chosen(version(1, "testing"), version(2, "testing")), "2")
})

test("the rules in play come before others", () => {
  assert.equal(chosen(version(3, "elsewhere", "other"), version(1, "playing")), "1")
})

test("the draft in the way is the one of the same rules", () => {
  const versions = [draft("foreign", "other"), draft("own"), version(1, "playing")]
  assert.equal(standing(versions, patches).draft?.id, "own")
})

test("an entry without a published version is refused", () => {
  assert.throws(() => standing([draft("own")], patches), /chưa xuất bản/)
})
