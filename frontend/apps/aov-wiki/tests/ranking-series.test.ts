import assert from "node:assert/strict"
import test from "node:test"
import {
  measureText,
  mixesVersions,
  capturedAfter,
  changeWay,
  daysOnPatch,
  LAST_TWO,
  marketPatches,
  measureChange,
  patchedKinds,
  rankingComparisons,
  rankingMovers,
  rankingRows,
  sortRankingRows,
  type RankingSeries,
  type RankingSeriesHero,
} from "../src/lib/ranking-series.ts"

const VN = "Asia/Ho_Chi_Minh"
const patch = (code: string, day: string) => ({
  code,
  markets: [
    { region: "VN", timeZone: VN, effectiveOn: day },
    { region: "TH", timeZone: "Asia/Bangkok", effectiveOn: null, effectiveAt: null },
  ],
})
const patches = marketPatches(
  [patch("2026-12-10", "2026-12-10"), patch("2026-11-26", "2026-11-26"), patch("2026-11-17", "2026-11-17")],
  "VN",
)
const taken = (...days: string[]) => days.map((day) => ({ capturedAt: `${day}T03:00:00Z` }))
const pairs = (days: string[]) =>
  rankingComparisons(taken(...days), patches).map(({ key, before, after }) => [key, before, after])

test("a market's patches come oldest first, and one it has no day for is left out", () => {
  assert.deepEqual(
    patches.map((row) => row.day),
    ["2026-11-17", "2026-11-26", "2026-12-10"],
  )
  assert.deepEqual(marketPatches([patch("2026-12-10", "2026-12-10")], "TH"), [])
  const moment = [{ code: "x", markets: [{ region: "VN", timeZone: VN, effectiveAt: "2026-12-09T20:00:00Z" }] }]
  assert.equal(marketPatches(moment, "VN")[0]!.day, "2026-12-10")
})

test("a capture on the patch's own day still shows the version before it", () => {
  const latest = patches.at(-1)!
  assert.equal(capturedAfter("2026-12-10T10:00:00Z", latest), false)
  // 18:00 UTC is already the next day in Vietnam.
  assert.equal(capturedAfter("2026-12-10T18:00:00Z", latest), true)
})

test("each patch is measured from the last capture before it to the last one before the next patch", () => {
  assert.deepEqual(pairs(["2026-11-11", "2026-11-18", "2026-11-25", "2026-12-02", "2026-12-09", "2026-12-16"]), [
    ["2026-12-10", 4, 5],
    ["2026-11-26", 2, 4],
    ["2026-11-17", 0, 2],
  ])
})

test("patches with no capture between them make one comparison", () => {
  const [only, ...rest] = rankingComparisons(taken("2026-11-11", "2026-12-22"), patches)
  assert.equal(rest.length, 0)
  assert.equal(only!.key, "2026-12-10")
  assert.equal(only!.patches.length, 3)
  assert.equal(daysOnPatch(only!, taken("2026-11-11", "2026-12-22")), 12)
})

test("a board of the first week after a patch still counts matches of the version before", () => {
  assert.equal(mixesVersions(6), true)
  assert.equal(mixesVersions(7), false)
})

test("the last two captures can be compared when no patch does so already", () => {
  assert.deepEqual(pairs(["2026-12-09", "2026-12-16", "2026-12-23"]), [
    ["2026-12-10", 0, 2],
    [LAST_TWO, 1, 2],
  ])
  assert.deepEqual(pairs(["2026-12-16", "2026-12-23"]), [[LAST_TWO, 0, 1]])
  assert.deepEqual(pairs(["2026-12-16"]), [])
  assert.deepEqual(pairs([]), [])
})

test("rates change in points and figures in percent", () => {
  assert.equal(measureChange("winRate", 49.42, 51.07), 1.65)
  assert.equal(measureChange("damageDealt", 60000, 63000), 5)
  assert.equal(measureChange("kills", 0, 3), null)
  assert.equal(measureChange("banRate", null, 3), null)
  assert.equal(changeWay("winRate", 0.09), undefined)
  assert.equal(changeWay("winRate", -0.1), "down")
  assert.equal(changeWay("gold", 0.4), undefined)
  assert.equal(changeWay("gold", null), undefined)
})

const hero = (heroCode: string, values: Partial<RankingSeriesHero>): RankingSeriesHero => {
  const none = [null, null]
  return {
    heroId: `id-${heroCode}`,
    heroCode,
    role: null,
    winRate: none,
    pickRate: none,
    banRate: none,
    damageDealt: none,
    kills: none,
    gold: none,
    damageTaken: none,
    assists: none,
    ...values,
  }
}
const series = {
  markets: [],
  snapshots: taken("2026-12-09", "2026-12-16") as RankingSeries["snapshots"],
  heroes: [
    hero("airi", { winRate: [48, 51], pickRate: [5, 6], banRate: [1, 1.05] }),
    hero("butterfly", { winRate: [52, 50], pickRate: [9, 7], banRate: [30, 24] }),
    hero("yan", { winRate: [50, 40], pickRate: [0.2, 0.1], banRate: [0, 0] }),
    hero("new", { winRate: [null, 53], pickRate: [null, 4], banRate: [null, 60] }),
    hero("gone", { winRate: [50, null] }),
  ],
} satisfies RankingSeries

test("a hero the later board lacks has no row, and one that joined has no change", () => {
  const rows = rankingRows(series, { before: 0, after: 1 })
  assert.deepEqual(
    rows.map((row) => [row.heroCode, row.change.winRate]),
    [
      ["airi", 3],
      ["butterfly", -2],
      ["yan", -10],
      ["new", null],
    ],
  )
  assert.equal(rankingRows(series).find((row) => row.heroCode === "airi")!.change.winRate, null)
})

test("a hero hardly picked is no win rate mover, and small moves are none at all", () => {
  const rows = rankingRows(series, { before: 0, after: 1 })
  const codes = (list: { heroCode: string }[]) => list.map((row) => row.heroCode)
  const win = rankingMovers(rows, "winRate", 5)
  assert.deepEqual([codes(win.up), codes(win.down)], [["airi"], ["butterfly"]])
  const ban = rankingMovers(rows, "banRate", 5)
  assert.deepEqual([codes(ban.up), codes(ban.down)], [[], ["butterfly"]])
})

test("a row carries the tier its rates give and its move", () => {
  const [airi, butterfly, , joined] = rankingRows(series, { before: 0, after: 1 })
  assert.deepEqual([airi!.tier?.tier, airi!.tierMove], [3, { from: 4, to: 3 }])
  assert.equal(butterfly!.tier?.tier, 2)
  assert.equal(joined!.tierMove, null)
})

test("a market with few matches tells no win rate mover and no change of tier that luck can make", () => {
  const few = {
    ...series,
    snapshots: series.snapshots.map((snapshot) => ({ ...snapshot, regionCode: "ID" })),
  }
  const rows = rankingRows(few, { before: 0, after: 1 })
  const win = rankingMovers(rows, "winRate", 5)
  assert.deepEqual([win.up, win.down], [[], []])
  assert.equal(rows.find((row) => row.heroCode === "airi")!.tierMove, null)
  // How many pick and ban a hero is told as anywhere.
  assert.equal(rankingMovers(rows, "banRate", 5).down[0]?.heroCode, "butterfly")
})

test("rows sort by a column or by its change, unknown values last", () => {
  const rows = rankingRows(series, { before: 0, after: 1 })
  const order = (...sort: Parameters<typeof sortRankingRows> extends [unknown, ...infer Rest] ? Rest : never) =>
    sortRankingRows(rows, ...sort).map((row) => row.heroCode)
  assert.deepEqual(order("tier"), ["new", "butterfly", "airi", "yan"])
  assert.deepEqual(order("winRate", true), ["yan", "butterfly", "airi", "new"])
  assert.deepEqual(order("winRate", false, true), ["airi", "butterfly", "yan", "new"])
})

test("a patch's change to a hero reaches the hero's forms, and two patches keep both kinds", () => {
  const rows = [
    {
      rows: [
        { heroId: "flowborn", kind: "BUFF" },
        { heroId: "airi", kind: "BUFF" },
      ],
    },
    { rows: [{ heroId: "airi", kind: "NERF" }, { heroId: "airi", kind: "NERF" }, { heroId: "yan" }] },
  ]
  const kinds = patchedKinds(rows, (row: { kind?: string }) => row.kind, new Map([["flowborn", ["mage", "marksman"]]]))
  assert.deepEqual(Object.fromEntries(kinds), {
    flowborn: ["BUFF"],
    mage: ["BUFF"],
    marksman: ["BUFF"],
    airi: ["BUFF", "NERF"],
  })
})

test("a rate reads as a percentage and a figure as a plain number, with a dash for a gap", () => {
  assert.equal(measureText("winRate", 49.42, "vi-VN"), "49,4%")
  assert.equal(measureText("winRate", 49.42, "en-US", true), "49.42%")
  assert.equal(measureText("damageDealt", 89331.4, "vi-VN"), "89.331")
  assert.equal(measureText("kills", 7.04, "en-US"), "7.0")
  assert.equal(measureText("kills", 7.04, "en-US", true), "7.04")
  assert.equal(measureText("banRate", null, "vi-VN"), "—")
})
