import assert from "node:assert/strict"
import { test } from "node:test"
import { canonicalHeroUrl } from "../src/app/legacy-hero-redirect"

test("legacy hero links preserve comparison filters, import state and anchors without touching media routes", () => {
  assert.equal(
    canonicalHeroUrl("/publishing/airi", "?revision=old&compare=base&view=history", "#skill-1"),
    "/hero/airi?revision=old&compare=base&view=history#skill-1",
  )
  assert.equal(canonicalHeroUrl("/publishing/import", "?job=existing"), "/hero/import?job=existing")
  assert.equal(canonicalHeroUrl("/publishing"), "/hero")
  assert.equal(canonicalHeroUrl("/hero/media", "?tab=head"), "/hero/media?tab=head")
  assert.equal(canonicalHeroUrl("/publishing-media"), "/publishing-media")
})
import {
  heroFixLocation,
  heroListLocation,
  heroLocationId,
  heroPageLocation,
  heroSourceLocation,
  patchHeroLocation,
  readHeroListLocation,
  readHeroLocation,
  switchHeroLocation,
} from "../src/features/publishing/model/hero-location"

test("the way back to the list keeps what it was narrowed to and drops the open hero", () => {
  const params = new URLSearchParams(
    "revision=revision-2&tab=skills&skill=skill-1&list=editing&q=air&role=MAGE&position=MID&hasWarnings=true",
  )
  assert.equal(heroListLocation(params), "/hero?list=editing&q=air&role=MAGE&position=MID&hasWarnings=true")
  assert.equal(heroListLocation(new URLSearchParams("revision=revision-2")), "/hero")
})

test("the filters of the list are read from the address, and unknown ones are ignored", () => {
  assert.deepEqual(
    readHeroListLocation(new URLSearchParams("list=patch&role=MAGE,NOBODY&position=MID,TOP&hasWarnings=true")),
    { scope: "patch", roles: ["MAGE"], positions: ["TOP", "MID"], warnings: true },
  )
  assert.deepEqual(readHeroListLocation(new URLSearchParams("list=other")), {
    scope: "all",
    roles: [],
    positions: [],
    warnings: false,
  })
})

test("a blocker opens its draft on the part to fix, and a patch blocker names no part", () => {
  const skills = new URL(heroFixLocation("airi", "draft-1", "SKILLS"), "http://localhost")
  assert.equal(skills.pathname, "/hero/airi")
  assert.deepEqual(Object.fromEntries(skills.searchParams), {
    revision: "draft-1",
    view: "overview",
    tab: "skills",
    section: "SKILLS",
    fix: "SKILLS",
  })
  assert.deepEqual(
    Object.fromEntries(new URL(heroFixLocation("airi", "draft-1", "PATCH"), "http://localhost").searchParams),
    { revision: "draft-1", view: "overview", fix: "PATCH" },
  )
})

test("a missing source image opens its hero where that data is shown", () => {
  const read = (address: string) => Object.fromEntries(new URL(address, "http://localhost").searchParams)
  assert.deepEqual(read(heroSourceLocation("airi", "draft-1", { area: "SKILL", skillKey: "passive" })), {
    revision: "draft-1",
    view: "overview",
    tab: "skills",
    skill: "passive",
  })
  assert.deepEqual(read(heroSourceLocation("airi", undefined, { area: "STATS" })), {
    view: "overview",
    tab: "overview",
  })
})

test("hero URL restores both tab levels and independent reading and translation languages", () => {
  const params = new URLSearchParams(
    "view=translations&tab=skills&section=SKILLS&readLocale=vi-VN&target=th-TH&source=en-US",
  )
  assert.deepEqual(readHeroLocation(params), {
    view: "translations",
    tab: "skills",
    section: "SKILLS",
    readLocale: "vi-VN",
    targetLocale: "th-TH",
    sourceLocale: "en-US",
  })
  const reading = patchHeroLocation(params, { view: "overview" })
  assert.equal(readHeroLocation(reading).tab, "skills")
  assert.equal(readHeroLocation(reading).readLocale, "vi-VN")
  assert.equal(readHeroLocation(reading).targetLocale, "th-TH")
  assert.equal(readHeroLocation(new URLSearchParams("locale=en-US"), true).targetLocale, "en-US")
  assert.equal(readHeroLocation(new URLSearchParams("locale=en-US"), true).readLocale, "vi-VN")
})

test("a hero's address carries its own state and the list beside it, and nothing else", () => {
  const params = new URLSearchParams(
    "hero=hero-42&season=s3&patch=baseline&list=patch&ruleset=regional&view=history&tab=skills&skill=skill-2-1&skillLayout=flat&revision=revision-2&compare=revision-0&diff=split&changes=skills&unrelated=value&translationKey=skill-2-1&translationField=description",
  )
  const url = new URL(heroPageLocation("hero-42", params), "http://localhost")
  assert.equal(url.pathname, "/hero/hero-42")
  assert.equal(url.searchParams.get("revision"), "revision-2")
  assert.equal(url.searchParams.get("view"), "history")
  assert.equal(url.searchParams.get("compare"), "revision-0")
  assert.equal(url.searchParams.get("diff"), "split")
  assert.equal(url.searchParams.get("ruleset"), "regional")
  assert.equal(url.searchParams.get("skill"), "skill-2-1")
  assert.equal(url.searchParams.get("skillLayout"), "flat")
  assert.equal(url.searchParams.get("translationKey"), "skill-2-1")
  assert.equal(url.searchParams.get("translationField"), "description")
  assert.equal(url.searchParams.get("list"), "patch")
  assert.equal(url.searchParams.get("hero"), null)
  assert.equal(url.searchParams.get("season"), null)
  assert.equal(url.searchParams.get("unrelated"), null)
})

test("unknown tabs and invalid identities are ignored safely", () => {
  const state = readHeroLocation(
    new URLSearchParams("view=invalid&tab=invalid&section=INVALID&target=invalid&readLocale=invalid"),
  )
  assert.equal(state.view, "overview")
  assert.equal(state.tab, "overview")
  assert.equal(state.section, "PROFILE")
  assert.equal(state.targetLocale, "en-US")
  assert.equal(state.readLocale, "vi-VN")
  assert.equal(heroLocationId("6001c409-56b5-42f3-b51d-8163d58c2e90"), "6001c409-56b5-42f3-b51d-8163d58c2e90")
  for (const value of [null, "", "../admin", "/heroes", "id?query", "id#hash", "x".repeat(129)]) {
    assert.equal(heroLocationId(value), "")
  }
})

test("going to another hero keeps the part being worked on and drops what belonged to the hero before", () => {
  const original = new URLSearchParams(
    "revision=old-revision&compare=old-base&diff=split&changes=skills&skill=skill-2-1&skin=old-skin&fix=SKILLS&view=translations&tab=skills&section=SKILLS&readLocale=vi-VN&target=th-TH&source=zh-TW&list=editing&q=dragon",
  )
  const before = original.toString()
  assert.equal(
    switchHeroLocation(original).toString(),
    "view=translations&tab=skills&section=SKILLS&readLocale=vi-VN&target=th-TH&source=zh-TW&list=editing&q=dragon",
  )
  assert.equal(original.toString(), before)
})

test("content sections share one page, so a section named as a view opens that page on it", () => {
  assert.deepEqual(
    [
      readHeroLocation(new URLSearchParams("view=skills")).view,
      readHeroLocation(new URLSearchParams("view=skills")).tab,
    ],
    ["overview", "skills"],
  )
  assert.equal(
    readHeroLocation(new URLSearchParams("view=videos&tab=skins")).tab,
    "skins",
    "An explicit tab still wins",
  )
  assert.equal(readHeroLocation(new URLSearchParams("view=media")).view, "overview")
  assert.equal(readHeroLocation(new URLSearchParams("view=history&tab=media")).view, "history")
})
