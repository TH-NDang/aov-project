import assert from "node:assert/strict"
import { test } from "node:test"
import type { SkinEntry } from "../src/lib/skin-api.ts"
import {
  firstSectionOf,
  newestSkins,
  recentSkins,
  releaseSection,
  releaseYears,
  skinsByRelease,
  type Release,
} from "../src/lib/skin-release.ts"

const month = (releasedOn: string): Release => ({ releasedOn, datePrecision: "MONTH" })

function skin(name: string, release?: Release, code?: string, pictured = true): SkinEntry {
  return {
    heroId: `hero-${name}`,
    heroCode: `hero-${name}`.toLowerCase(),
    heroName: `Hero ${name}`,
    skinKey: name,
    name,
    rarityCode: code,
    badge: code ? { code, name: code, actualLocale: "vi-VN" } : undefined,
    actualLocale: "vi-VN",
    release,
    portrait: pictured ? { assetId: name, currentVersion: { versionId: name, url: `https://img/${name}` } } : undefined,
  } as SkinEntry
}

const sectionsOf = (sections: { key: string; items: SkinEntry[] }[]) =>
  sections.map((section) => [section.key, section.items.map((entry) => entry.name)])

test("a release is filed under its month, or its year when only the year is known, and none without a date", () => {
  assert.equal(releaseSection({ releasedOn: "2026-11-20", datePrecision: "DAY" }), "2026-11")
  assert.equal(releaseSection(month("2026-11-01")), "2026-11")
  assert.equal(releaseSection({ releasedOn: "2019-01-01", datePrecision: "YEAR" }), "2019")
  assert.equal(releaseSection(undefined), "none")
})

test("months run newest first, a year alone after its months, and skins with no date last", () => {
  const skins = [
    skin("Old", { releasedOn: "2025-01-01", datePrecision: "YEAR" }),
    skin("Undated"),
    skin("January", month("2025-01-01")),
    skin("November", month("2026-11-01")),
    skin("October", { releasedOn: "2026-10-21", datePrecision: "DAY" }),
  ]
  assert.deepEqual(sectionsOf(skinsByRelease(skins, "vi-VN")), [
    ["2026-11", ["November"]],
    ["2026-10", ["October"]],
    ["2025-01", ["January"]],
    ["2025", ["Old"]],
    ["none", ["Undated"]],
  ])
})

test("within a month the finest rank comes first", () => {
  const skins = [skin("A tier", month("2026-11-01"), "a"), skin("SS tier", month("2026-11-01"), "ss")]
  assert.deepEqual(sectionsOf(skinsByRelease(skins, "vi-VN")), [["2026-11", ["SS tier", "A tier"]]])
})

test("the cover shows the newest dated skins with a picture", () => {
  const skins = [
    skin("Undated"),
    skin("Unpictured", month("2026-12-01"), undefined, false),
    skin("November", month("2026-11-01")),
    skin("March", month("2026-03-01")),
  ]
  assert.deepEqual(
    newestSkins(skins, 5, "vi-VN").map((entry) => entry.name),
    ["November", "March"],
  )
  assert.deepEqual(newestSkins([skin("Undated")], 5, "vi-VN"), [])
})

test("the recent row takes whole months until it holds enough, and stops at its most", () => {
  const skins = [
    skin("N1", month("2026-11-01")),
    skin("N2", month("2026-11-01")),
    skin("O1", month("2026-10-01")),
    skin("S1", month("2026-09-01")),
    skin("Y", { releasedOn: "2026-01-01", datePrecision: "YEAR" }),
  ]
  assert.deepEqual(
    recentSkins(skins, "vi-VN", 2, 16).map((entry) => entry.name),
    ["N1", "N2"],
  )
  assert.deepEqual(
    recentSkins(skins, "vi-VN", 3, 16).map((entry) => entry.name),
    ["N1", "N2", "O1"],
  )
  assert.deepEqual(
    recentSkins(skins, "vi-VN", 10, 3).map((entry) => entry.name),
    ["N1", "N2", "O1"],
  )
})

test("the jump strip counts each year, newest first, and lands on the year's first month", () => {
  const counts = new Map([
    ["2026-11", 3],
    ["2026-02", 1],
    ["2025-12", 4],
    ["2025", 2],
    ["none", 7],
  ])
  assert.deepEqual(
    [...releaseYears(counts)],
    [
      ["2026", 4],
      ["2025", 6],
      ["none", 7],
    ],
  )
  assert.equal(firstSectionOf("2025", [...counts.keys()]), "2025-12")
  assert.equal(firstSectionOf("none", [...counts.keys()]), "none")
})
