import assert from "node:assert/strict"
import test from "node:test"
import { marketReleases } from "../src/lib/market-releases.ts"
import { daysOnPatch, marketPatches, mixesVersions, rankingComparisons } from "../src/lib/ranking-series.ts"
import type { PatchRelease } from "../src/lib/updates-api.ts"

const ZONES = { VN: "Asia/Ho_Chi_Minh", TH: "Asia/Bangkok", ID: "Asia/Jakarta" }
const release = (code: string, days: Partial<Record<keyof typeof ZONES, string>>) =>
  ({
    id: `patch-${code}`,
    variantId: `variant-${code}`,
    code,
    markets: Object.entries(days).map(([region, effectiveOn]) => ({
      region,
      timeZone: ZONES[region as keyof typeof ZONES],
      effectiveOn,
    })),
  }) as PatchRelease

const december = release("2026-12-10", { VN: "2026-12-10", TH: "2026-12-10", ID: "2026-12-10" })
const season = release("2027-s1", { ID: "2026-12-30" })

test("a version only another market got comes from the test server's list, marked as ahead", () => {
  const list = marketReleases([december], [season])
  assert.deepEqual(
    marketPatches(list, "ID").map(({ code, day, patch }) => [code, day, !!patch.ahead]),
    [
      ["2026-12-10", "2026-12-10", false],
      ["2027-s1", "2026-12-30", true],
    ],
  )
  assert.deepEqual(
    marketPatches(list, "VN").map(({ code }) => code),
    ["2026-12-10"],
  )
})

test("a version both lists name is out, and is told once", () => {
  const list = marketReleases([season, december], [season])
  assert.deepEqual(
    list.map(({ code, ahead }) => [code, !!ahead]),
    [
      ["2027-s1", false],
      ["2026-12-10", false],
    ],
  )
})

test("the first board after that version is read as a mix of it and the one before", () => {
  const patches = marketPatches(marketReleases([december], [season]), "ID")
  const boards = ["2026-12-27", "2026-12-31"].map((day) => ({ capturedAt: `${day}T05:00:00Z` }))
  const [newest] = rankingComparisons(boards, patches)
  assert.deepEqual(
    newest!.patches.map(({ code }) => code),
    ["2027-s1"],
  )
  assert.equal(daysOnPatch(newest!, boards), 1)
  assert.ok(mixesVersions(1))
})
