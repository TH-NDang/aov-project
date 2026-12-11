import assert from "node:assert/strict"
import { test } from "node:test"
import {
  findWikiPatch,
  patchChangeWord,
  patchHeroGroups,
  vietnamDay,
  wikiPatchUrl,
  type WikiPatch,
} from "../src/lib/patch-peek.ts"

const patch = (id: string, code: string, extra: Partial<WikiPatch> = {}): WikiPatch => ({
  id,
  code,
  variantId: `variant-${id}`,
  title: null,
  summary: null,
  effectiveAt: null,
  ...extra,
})

const patches = [patch("a", "2026-11-26"), patch("b", "2026-08-26"), patch("c", "2026-08-13")]

test("a patch is found by its id alone, else by its variant, else by its code", () => {
  assert.equal(findWikiPatch(patches, { id: "b" })?.code, "2026-08-26")
  assert.equal(findWikiPatch(patches, { id: "gone", code: "2026-08-13" }), null)
  assert.equal(findWikiPatch(patches, { variantId: "variant-c", code: "2026-11-26" })?.id, "c")
  assert.equal(findWikiPatch(patches, { variantId: "unknown", code: "2026-11-26" })?.id, "a")
  assert.equal(findWikiPatch(patches, null), null)
  assert.equal(findWikiPatch(undefined, { id: "a" }), null)
})

test("the day in Vietnam is the market's own, else its moment there, else the code", () => {
  const thailandFirst = patch("d", "2026-08-26", {
    markets: [
      { region: "TH", timeZone: "Asia/Bangkok", effectiveOn: "2026-08-26" },
      { region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveOn: "2026-08-27" },
    ],
  })
  assert.equal(vietnamDay(thailandFirst), "2026-08-27")
  // Five past midnight in Vietnam is still the evening before in UTC.
  assert.equal(vietnamDay(patch("e", "2026-08-13", { effectiveAt: "2026-08-13T17:05:00Z" })), "2026-08-14")
  assert.equal(vietnamDay(patch("f", "2026-09-29")), "2026-09-29")
  assert.equal(vietnamDay(patch("g", "s3-2026-observed")), null)
})

test("heroes are grouped by what happened to them, new ones first and fixes last, each hero once", () => {
  const groups = patchHeroGroups([
    { heroId: "h1", heroCode: "airi", overallKind: "FIX" },
    { heroId: "h2", heroCode: "lu-bu", overallKind: "NERF" },
    { heroId: "h3", heroCode: "evita", overallKind: "BUFF", introducesHero: true },
    { heroId: "h4", heroCode: "kahlii", overallKind: "BUFF" },
    { heroId: "h4", heroCode: "kahlii", overallKind: "NERF" },
    { heroId: "h5", heroCode: "raz", overallKind: "SOMETHING_NEW" },
    { heroId: "h6", heroCode: "zuka" },
    { heroCode: "no-id", overallKind: "BUFF" },
  ])
  assert.deepEqual(
    groups.map(({ kind, tone, heroes }) => [kind, tone, heroes.map((hero) => hero.code)]),
    [
      ["RELEASE", "new", ["evita"]],
      ["BUFF", "up", ["kahlii"]],
      ["NERF", "down", ["lu-bu"]],
      ["SOMETHING_NEW", "adjust", ["raz"]],
      ["UPDATED", "adjust", ["zuka"]],
      ["FIX", "adjust", ["airi"]],
    ],
  )
  assert.deepEqual(patchHeroGroups(undefined), [])
})

test("each group is tagged with the Wiki's short word, a fix with its own", () => {
  const words = patchHeroGroups([
    { heroId: "h1", overallKind: "BUFF" },
    { heroId: "h2", overallKind: "NERF" },
    { heroId: "h3", overallKind: "REWORK" },
    { heroId: "h4", introducesHero: true },
    { heroId: "h5", overallKind: "ADJUSTMENT" },
    { heroId: "h6", overallKind: "FIX" },
  ]).map(({ kind, tone }) => patchChangeWord(kind, tone))
  assert.deepEqual(words, ["New", "Rework", "Buff", "Nerf", "Tweak", "Fix"])
})

test("a patch opens on its Wiki page in the reader's language", () => {
  assert.equal(
    wikiPatchUrl("https://athahub.com/", "2026-11-26", "vi-VN"),
    "https://athahub.com/vi/cap-nhat/2026-11-26",
  )
  assert.equal(wikiPatchUrl("https://athahub.com", "2026-11-26", "en"), "https://athahub.com/en/updates/2026-11-26")
})

test("a hero with forms is one hero in each kind, named by its form when only one form took that kind", () => {
  const flowborn = { holderId: "flowborn", holderCode: "flowborn" }
  const groups = patchHeroGroups([
    { heroId: "flowborn-ad", heroCode: "flowborn-ad", introducesHero: true, ...flowborn },
    { heroId: "flowborn", heroCode: "flowborn", introducesHero: true },
    { heroId: "laville", heroCode: "laville", overallKind: "BUFF" },
    { heroId: "flowborn-mid", heroCode: "flowborn-mid", overallKind: "NERF", ...flowborn },
  ])
  assert.deepEqual(
    groups.map(({ kind, heroes }) => [kind, heroes.map((hero) => hero.code)]),
    [
      ["RELEASE", ["flowborn"]],
      ["BUFF", ["laville"]],
      ["NERF", ["flowborn-mid"]],
    ],
  )
  // Each keeps the forms that took its kind, so the card draws them in their own pictures.
  assert.deepEqual(
    groups.map(({ heroes }) => heroes.map((hero) => hero.forms)),
    [[["flowborn-ad"]], [[]], [["flowborn-mid"]]],
  )
  const both = patchHeroGroups([
    { heroId: "flowborn-ad", heroCode: "flowborn-ad", overallKind: "BUFF", ...flowborn },
    { heroId: "flowborn-mid", heroCode: "flowborn-mid", overallKind: "BUFF", ...flowborn },
  ])
  assert.deepEqual(both[0]?.heroes, [{ id: "flowborn", code: "flowborn", forms: ["flowborn-ad", "flowborn-mid"] }])
})
