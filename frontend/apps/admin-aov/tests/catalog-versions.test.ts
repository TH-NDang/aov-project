import assert from "node:assert/strict"
import { test } from "node:test"
import type { PublicationOverview } from "../src/features/publishing/api/publication-overview"
import { patchOrder } from "../src/lib/patch-order"
import { splitVersions } from "../src/features/warehouse/model/catalog-versions"
import { item, revision } from "./fixtures/armory-page"

const patch = (id: string, rulesetOrdinal: number, rulesetId = "rules") => ({ id, rulesetId, rulesetOrdinal })
const overview = {
  markets: [{ code: "VN", currentReleaseId: "release" }],
  releases: [{ id: "release", variantId: "playing" }],
  variants: [
    patch("summer", 5),
    patch("spring", 4),
    patch("playing", 3),
    patch("before", 2),
    patch("elsewhere", 9, "other"),
  ],
} as unknown as PublicationOverview
const order = patchOrder(overview, "rules")

const version = (id: string, effectiveFromPatchVariantId: string, state: "PUBLISHED" | "DRAFT" = "PUBLISHED") => ({
  id: "sword",
  code: "sword",
  revision: revision("sword", { id, state, effectiveFromPatchVariantId }),
  content: item("Kiếm dài"),
  missingFields: [],
})
type Version = ReturnType<typeof version>
const split = (newest: Version, { inForce = [], drafts = [] }: { inForce?: Version[]; drafts?: Version[] } = {}) => {
  const [{ live, coming } = {}] = splitVersions<"items">([newest], { inForce, drafts, order })
  return { live: live?.revision.id, coming: coming?.revision.id }
}

test("the patches after the one in play come nearest first, those of another ruleset left out", () => {
  assert.deepEqual(
    order.later.map(({ id }) => id),
    ["spring", "summer"],
  )
})

test("a ruleset no market plays has no later patch", () => {
  assert.deepEqual(patchOrder(overview, "other").later, [])
})

test("an entry no later patch touched has only the version players have", () => {
  assert.deepEqual(split(version("a", "before")), { live: "a", coming: undefined })
})

test("an entry a later patch touched is read again as the patch in play leaves it", () => {
  const read = split(version("b", "spring"), { inForce: [version("a", "before")] })
  assert.deepEqual(read, { live: "a", coming: "b" })
})

test("a draft of the version in play stands in for it", () => {
  const read = split(version("b", "spring"), {
    inForce: [version("a", "before")],
    drafts: [version("c", "playing", "DRAFT")],
  })
  assert.deepEqual(read, { live: "c", coming: "b" })
})

test("an entry a later patch brings has no version in play", () => {
  assert.deepEqual(split(version("b", "spring")), { live: undefined, coming: "b" })
})
