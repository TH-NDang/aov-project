import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Content } from "../src/lib/hero-types"
import { withSkinEdits } from "../src/features/skins/save-cells"
import type { SheetRow } from "../src/features/skins/skins-model"
import {
  cellProblems,
  dateText,
  readDate,
  readyCells,
  releaseToSave,
  sourceKindOf,
  withCells,
  type TypedCells,
} from "../src/features/skins/typed-cells"

const row = (skinKey: string, more: Partial<SheetRow> = {}): SheetRow => ({
  key: `airi:${skinKey}`,
  heroId: "airi",
  skinKey,
  title: "Cô dâu",
  heroName: "Airi",
  ...more,
})
const typed = (...entries: [SheetRow, TypedCells][]) =>
  new Map(entries.map(([at, cells]) => [at.key, { row: at, cells }]))

describe("a date typed into the sheet", () => {
  it("is read as far as it is known: a day, a month or a year", () => {
    assert.deepEqual(readDate("8/4/2026"), { releasedOn: "2026-04-08", datePrecision: "DAY" })
    assert.deepEqual(readDate(" 04.2026 "), { releasedOn: "2026-04-01", datePrecision: "MONTH" })
    assert.deepEqual(readDate("2026"), { releasedOn: "2026-01-01", datePrecision: "YEAR" })
  })

  it("can be typed with number keys alone or copied from a data file", () => {
    assert.equal(readDate("08042026")?.releasedOn, "2026-04-08")
    assert.equal(readDate("042026")?.datePrecision, "MONTH")
    assert.equal(readDate("2026-04-08")?.releasedOn, "2026-04-08")
  })

  it("is not read when there is no such day or the game was not out yet", () => {
    for (const text of ["31/2/2026", "13/2026", "8/4/26", "8/4/2010", "tháng tư", "8/4"])
      assert.equal(readDate(text), null)
  })

  it("reads back the way it was typed", () => {
    for (const text of ["8/4/2026", "4/2026", "2026"]) assert.equal(dateText(readDate(text)!), text)
  })

  it("is checked when it comes with its source, and waits for review without one", () => {
    const url = "https://www.youtube.com/watch?v=abc"

    assert.deepEqual(releaseToSave({ date: "4/2026", source: ` ${url} ` }), {
      releasedOn: "2026-04-01",
      datePrecision: "MONTH",
      sources: [{ kind: "OFFICIAL_VIDEO", url, note: null }],
      note: null,
      reviewed: true,
      expectedVersion: null,
    })
    assert.equal(releaseToSave({ date: "4/2026" }).reviewed, false)
  })

  it("names its source by the site it is on", () => {
    assert.equal(sourceKindOf("https://lienquan.garena.vn/tin-tuc/chi-tiet-ban-cap-nhat-s4"), "PATCH_NOTE")
    assert.equal(sourceKindOf("https://lienquan.garena.vn/tin-tuc/trang-phuc-moi"), "OFFICIAL_POST")
    assert.equal(sourceKindOf("https://notgarena.vn/ban-cap-nhat"), "OTHER")
  })
})

describe("the cells of a line", () => {
  it("are nothing to save once they are back to what is recorded", () => {
    const at = row("bride", { english: "Bride", badge: { code: "a", name: "Bậc A" } })

    assert.equal(withCells({ row: at, cells: { english: "Brid" } }, { english: "Bride" }), null)
    assert.equal(withCells({ row: at, cells: {} }, { badge: { code: "a", name: "Bậc A" } }), null)
  })

  it("drop the source with the date it belongs to", () => {
    assert.equal(withCells({ row: row("bride"), cells: { date: "2026", source: "https://x.vn" } }, { date: "" }), null)
  })

  it("say what is wrong beside the cell", () => {
    const problems = (cells: TypedCells) => Object.keys(cellProblems({ row: row("bride"), cells }))

    assert.deepEqual(problems({ date: "4/20" }), ["date"])
    assert.deepEqual(problems({ date: "4/2026", source: "youtube" }), ["date"])
    assert.deepEqual(problems({ english: "Cô dâu" }), ["english"])
    assert.deepEqual(problems({ date: "4/2026", english: "Bride" }), [])
  })

  it("are saved without those that are not ready, the skins of a hero together", () => {
    const { ready, count, waiting } = readyCells(
      typed(
        [row("bride"), { date: "4/20", english: "Bride" }],
        [row("white"), { badge: null }],
        [row("ninja", { heroId: "hayate", key: "hayate:ninja" }), { date: "2026" }],
      ),
    )

    assert.deepEqual([count, waiting], [4, 1])
    assert.deepEqual(
      ready.dates.map((entry) => entry.row.key),
      ["hayate:ninja"],
    )
    assert.deepEqual(
      ready.heroes.map(({ heroId, skins }) => [heroId, skins.map(({ cells }) => cells)]),
      [["airi", [{ english: "Bride" }, { badge: null }]]],
    )
  })
})

describe("the skins of a hero with the edits in them", () => {
  const text = { description: null, acquisitionNote: "Sự kiện" }
  const content = {
    SKINS: {
      sources: [],
      skins: [
        { skinKey: "bride", rarityCode: null, translations: [{ locale: "vi-VN", name: "Cô dâu", ...text }] },
        { skinKey: "white", rarityCode: "a", translations: [{ locale: "vi-VN", name: "Bạch", ...text }] },
      ],
    },
  } as unknown as Content

  it("gain the English name and the badge, and nothing else changes", () => {
    const edit = { row: row("bride"), cells: { english: "Bride", badge: { code: "ss", name: "Bậc SS" } } }

    const [section] = withSkinEdits(content, [edit]).sections
    const [bride, white] = section!.content.skins

    assert.equal(bride!.rarityCode, "ss")
    assert.deepEqual(bride!.translations[1], {
      locale: "en-US",
      name: "Bride",
      description: null,
      acquisitionNote: null,
    })
    assert.deepEqual(white, content.SKINS!.skins[1])
  })

  it("are refused when the skin is gone from the hero", () => {
    assert.throws(() => withSkinEdits(content, [{ row: row("gone"), cells: { english: "Gone" } }]), /không còn/)
  })
})
