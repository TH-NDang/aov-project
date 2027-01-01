import assert from "node:assert/strict"
import { test } from "node:test"
import { blendMarkets, marketSpread, strongEverywhere, tierGaps } from "../src/lib/ranking-blend.ts"
import type { RankingPatch, RankingSeries, RankingSeriesHero } from "../src/lib/ranking-series.ts"

type Rates = [win: number | null, pick: number | null, ban: number | null]

const none = (days: number) => Array.from({ length: days }, () => null)
const hero = (heroCode: string, rates: Rates[], damage?: number[]): RankingSeriesHero => ({
  heroId: heroCode,
  heroCode,
  role: "MAGE",
  winRate: rates.map((entry) => entry[0]),
  pickRate: rates.map((entry) => entry[1]),
  banRate: rates.map((entry) => entry[2]),
  damageDealt: damage ?? none(rates.length),
  kills: none(rates.length),
  gold: none(rates.length),
  damageTaken: none(rates.length),
  assists: none(rates.length),
})
const patch = (code: string, day = code): RankingPatch => ({ code, day, timeZone: "Asia/Bangkok", patch: null })
const market = (
  regionCode: string,
  days: string[],
  heroes: RankingSeriesHero[],
  patches = [patch("2026-11-26"), patch("2026-12-10")],
) => ({
  regionCode,
  patches,
  series: {
    markets: [],
    snapshots: days.map((day) => ({
      code: `${regionCode}-${day}`,
      capturedAt: `${day}T03:00:00Z`,
      sourceTimeZone: "Asia/Bangkok",
    })) as RankingSeries["snapshots"],
    heroes,
  },
})
const close = (value: number | null | undefined, expected: number) =>
  assert.ok(Math.abs((value ?? NaN) - expected) < 1e-9, `${value} is not ${expected}`)

test("markets count alike, and a win rate counts more where the hero is picked more", () => {
  const blend = blendMarkets([
    market("VN", ["2026-12-18"], [hero("airi", [[48, 9, 2]], [100])]),
    market("TH", ["2026-12-18"], [hero("airi", [[56, 1, 6]], [200])]),
  ])!
  const [airi] = blend.rows
  close(airi!.now.pickRate, 5)
  close(airi!.now.banRate, 4)
  close(airi!.now.winRate, 48.8)
  close(airi!.now.damageDealt, 110)
  assert.deepEqual(marketSpread(airi!, "winRate"), { low: 48, high: 56 })
  assert.equal(marketSpread(airi!, "kills"), null)
  assert.equal(airi!.change.winRate, null, "A blend is not compared over time")
})

test("a value only some markets have is blended from those", () => {
  const blend = blendMarkets([
    market("VN", ["2026-12-18"], [hero("airi", [[48, 4, null]]), hero("new", [[51, 3, 1]])]),
    market("TH", ["2026-12-18"], [hero("airi", [[50, null, 6]])]),
  ])!
  const [airi, joined] = blend.rows
  close(airi!.now.winRate, 48)
  close(airi!.now.banRate, 6)
  close(joined!.now.winRate, 51)
  assert.deepEqual([...joined!.markets!.keys()], ["VN"])
})

test("only captures of one version are blended, the newest that two markets have", () => {
  const rates: Rates = [50, 5, 5]
  const three = [rates, rates, rates]
  const blend = blendMarkets([
    market("VN", ["2026-12-04", "2026-12-09", "2026-12-18"], [hero("airi", three)]),
    market("TH", ["2026-12-04", "2026-12-08"], [hero("airi", [rates, rates])]),
    market("TW", ["2026-12-05"], [hero("airi", [rates])]),
  ])!
  assert.equal(blend.patch?.code, "2026-11-26", "One market alone on the newest version makes no blend")
  assert.deepEqual(
    blend.markets.map((entry) => entry.capture.capturedAt.slice(0, 10)),
    ["2026-12-09", "2026-12-08", "2026-12-05"],
    "Each market gives its last capture of that version",
  )

  const newer = blendMarkets([
    market("VN", ["2026-12-18"], [hero("airi", [rates])]),
    market("TH", ["2026-12-12"], [hero("airi", [rates])], [patch("2026-12-10", "2026-12-14")]),
    market("TW", ["2026-12-17"], [hero("airi", [rates])]),
  ])!
  assert.deepEqual([newer.patch?.code, newer.behind], ["2026-12-10", ["TH"]], "A market gets a patch on its own day")
  assert.deepEqual(
    newer.markets.map((entry) => entry.regionCode),
    ["VN", "TW"],
  )
})

test("a board of the first week after a patch stands for neither version", () => {
  const rates: Rates = [50, 5, 5]
  const heroes = [hero("airi", [rates, rates])]
  const blend = blendMarkets([
    market("ID", ["2026-12-09", "2026-12-16"], heroes),
    market("TH", ["2026-12-08", "2026-12-12"], heroes),
  ])!
  assert.equal(blend.patch?.code, "2026-11-26", "Two boards with days of both versions make no blend of the newer one")
  assert.deepEqual(
    blend.markets.map((entry) => entry.capture.capturedAt.slice(0, 10)),
    ["2026-12-09", "2026-12-08"],
  )
})

test("nothing is blended while no two markets share a version", () => {
  const heroes = [hero("airi", [[50, 5, 5]])]
  assert.equal(blendMarkets([market("VN", ["2026-12-18"], heroes), market("TH", ["2026-12-01"], heroes)]), undefined)
})

test("strong everywhere asks for T0 or T1 in every market, not the same everywhere for a strong one that falls", () => {
  const top: Rates = [54, 20, 45]
  const low: Rates = [47, 2, 0]
  const blend = blendMarkets([
    market("VN", ["2026-12-18"], [hero("all", [top]), hero("split", [top]), hero("weak", [low]), hero("here", [top])]),
    market("TH", ["2026-12-18"], [hero("all", [top]), hero("split", [low]), hero("weak", [low])]),
  ])!
  const codes = (rows: { heroCode: string }[]) => rows.map((row) => row.heroCode)
  assert.deepEqual(codes(strongEverywhere(blend.rows, 2, 5)), ["all"], "A hero one market lacks is not everywhere")
  assert.deepEqual(codes(tierGaps(blend.rows, 2, 5)), ["split"])
})
