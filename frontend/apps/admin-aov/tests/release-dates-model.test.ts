import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { ReleaseDate } from "../src/lib/api/publishing-api"
import {
  filterReleaseRows,
  releaseCounts,
  releaseEditorPath,
  releaseRows,
  type CatalogHero,
  type CatalogSkin,
} from "../src/features/release-dates/release-dates-model"
import { onlyCrossChecks, sourcesToSave } from "../src/features/publishing/model/release-dates"

const heroes: CatalogHero[] = [
  { id: "valhein", code: "valhein", name: "Valhein", forms: [] },
  {
    id: "flowborn",
    code: "flowborn",
    name: "Flowborn",
    forms: [
      { id: "flowborn-ad", code: "flowborn-ad", name: "Flowborn Xạ thủ" },
      { id: "flowborn-mid", code: "flowborn-mid", name: "Flowborn Pháp sư" },
    ],
  },
]
const skins: CatalogSkin[] = [
  { heroId: "valhein", heroName: "Valhein", skinKey: "valhein-2", name: "Thợ săn", badge: "Bậc A" },
  { heroId: "valhein", heroName: "Valhein", skinKey: "valhein-1", name: "Chiến thần", badge: "Bậc SS" },
]
const release = (heroId: string, skinKey: string | null, reviewedAt: string | null = null): ReleaseDate => ({
  heroId,
  skinKey,
  releasedOn: "2026-04-08",
  datePrecision: "DAY",
  sources: [],
  reviewedAt,
  version: 0,
  updatedAt: "2026-12-10T00:00:00Z",
})

describe("release review rows", () => {
  it("dates a hero with forms form by form, never the hero holding them", () => {
    const rows = releaseRows(heroes, skins, [])

    assert.deepEqual(
      rows.filter((row) => !row.skinKey).map((row) => row.heroId),
      ["flowborn-ad", "flowborn-mid", "valhein"],
    )
  })

  it("lists a hero's own date before its skins in name order", () => {
    const rows = releaseRows(heroes, skins, [])

    assert.deepEqual(
      rows.filter((row) => row.heroName === "Valhein").map((row) => row.title),
      ["Valhein", "Chiến thần", "Thợ săn"],
    )
  })

  it("keeps a recorded release whose skin the catalog does not show, so it can still be reviewed", () => {
    const rows = releaseRows(heroes, skins, [release("valhein", "valhein-hidden")])

    assert.ok(rows.some((row) => row.skinKey === "valhein-hidden" && row.release))
  })

  it("sorts rows into waiting, checked and undated", () => {
    const rows = releaseRows(heroes, skins, [
      release("valhein", "valhein-1"),
      release("flowborn-ad", null, "2026-12-10T08:00:00Z"),
    ])

    assert.deepEqual(releaseCounts(rows, "all", ""), { pending: 1, reviewed: 1, missing: 3 })
    assert.deepEqual(
      filterReleaseRows(rows, "missing", "skin", "").map((row) => row.title),
      ["Thợ săn"],
    )
  })

  it("finds rows by hero name or badge without accents", () => {
    const rows = releaseRows(heroes, skins, [])

    assert.deepEqual(
      filterReleaseRows(rows, "missing", "all", "bac ss").map((row) => row.title),
      ["Chiến thần"],
    )
  })

  it("opens a skin's date on the hero's skins tab at that skin", () => {
    assert.equal(
      releaseEditorPath({ heroId: "valhein", skinKey: "valhein-1" }),
      "/hero/valhein?tab=skins&skin=valhein-1",
    )
  })
})

describe("release sources of the form", () => {
  it("drops empty rows and keeps the order the editor gave", () => {
    const result = sourcesToSave([
      { kind: "PATCH_NOTE", url: " https://lienquan.garena.vn/a ", note: "" },
      { kind: "CROSS_CHECK", url: "", note: "" },
      { kind: "CROSS_CHECK", url: "https://fandom.example/b", note: "Fandom" },
    ])

    assert.deepEqual(result, {
      sources: [
        { kind: "PATCH_NOTE", url: "https://lienquan.garena.vn/a", note: null },
        { kind: "CROSS_CHECK", url: "https://fandom.example/b", note: "Fandom" },
      ],
    })
  })

  it("names the row whose link is not a web address", () => {
    assert.deepEqual(sourcesToSave([{ kind: "OTHER", url: "patch notes", note: "x" }]), {
      problem: "Nguồn 1 cần một liên kết http(s).",
    })
  })

  it("does not let cross-checks alone stand for the market's date", () => {
    assert.equal(onlyCrossChecks([{ kind: "CROSS_CHECK", url: "https://fandom.example" }]), true)
    assert.equal(
      onlyCrossChecks([
        { kind: "CROSS_CHECK", url: "https://fandom.example" },
        { kind: "OFFICIAL_VIDEO", url: "https://youtu.be/x" },
      ]),
      false,
    )
  })
})
