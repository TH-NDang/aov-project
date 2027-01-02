import assert from "node:assert/strict"
import { test } from "node:test"
import { patchNotesPath, pathAtVersion, testBuildPatch, testNotesPlace } from "../src/lib/test-build.ts"

const release = { id: "patch", variantId: "variant", code: "2027-s1", title: "Phiên bản S1 2027" }

test("a patch on the test server reads as a version of its own, after every version that is out", () => {
  const build = testBuildPatch(release, "aov")

  assert.equal(build.id, "variant")
  assert.equal(build.patchId, "patch")
  assert.equal(build.title, "Phiên bản S1 2027")
  assert.equal(build.rulesetId, "aov")
  assert.equal(build.onTest, true)
  assert.equal(build.isCurrent, false)
  assert.ok(build.ordinal > 1_000_000)
})

test("a patch the reader's own market plays has the day it came out there", () => {
  const markets = [{ region: "ID", timeZone: "Asia/Jakarta", effectiveOn: "2026-12-30" }]
  const played = testBuildPatch({ ...release, markets }, "aov", "ID")
  assert.equal(played.playedIn, "ID")
  assert.equal(played.regionalDate, "2026-12-30")
  assert.equal(played.onTest, true)
  assert.equal(testBuildPatch({ ...release, markets }, "aov", "TH").playedIn, undefined)
})

test("the full notes of a test build are on the test server's page, those of a released version on its own", () => {
  assert.equal(patchNotesPath(testBuildPatch(release, "aov")), `/updates/test-server?patch=${release.code}`)
  assert.equal(patchNotesPath({ code: "2026-12-01" }), "/updates/2026-12-01")
})

test("a page opens at a version whatever its path already carries", () => {
  assert.equal(pathAtVersion("/hero/airi", { patchVariantId: "v1" }), "/hero/airi?patch=v1")
  assert.equal(
    pathAtVersion("/hero/airi?region=TW#skills", { seasonId: "s4", patchVariantId: "v1" }),
    "/hero/airi?region=TW&season=s4&patch=v1#skills",
  )
  assert.equal(pathAtVersion("/hero/airi", {}), "/hero/airi")
})

test("what has no page at a test build opens at its place in the notes", () => {
  assert.equal(testNotesPlace("hero", "oswin", "2027-s1"), "/updates/test-server?patch=2027-s1&hero=oswin")
  assert.equal(
    testNotesPlace("item", "guom-nguyen-to", "2027-s1"),
    "/updates/test-server?patch=2027-s1&item=guom-nguyen-to",
  )
})
