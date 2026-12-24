import assert from "node:assert/strict"
import { test } from "node:test"
import { heroRuns, heroSortOf, type HeroPrice, type HeroStanding } from "../src/lib/hero-order.ts"

const hero = (code: string, difficulty?: number, name = code) => ({ id: code, code, name, difficulty })
const options = (standings: Record<string, Partial<HeroStanding>> = {}) => ({
  standings: new Map(
    Object.entries(standings).map(([id, standing]) => [
      id,
      { tier: null, winRate: null, pickRate: null, banRate: null, ...standing },
    ]),
  ),
  difficultyMaximum: 10,
  bandLabel: (band: string) => band,
  unplaced: "none",
  locale: "vi-VN",
})

test("by name, a hero files under the first letter of the name the reader sees, not of its code", () => {
  const runs = heroRuns(
    [
      hero("zanis", undefined, "Triệu Vân"),
      hero("diaochan", undefined, "Điêu Thuyền"),
      hero("tel", undefined, "Tel'Annas"),
    ],
    "name",
    options(),
  )
  assert.deepEqual(shape(runs), [
    ["D", ["diaochan"]],
    ["T", ["tel", "zanis"]],
  ])
})
const shape = (runs: ReturnType<typeof heroRuns>) => runs.map((run) => [run.label, run.heroes.map((h) => h.code)])

test("an unknown order in the address reads as the alphabetical one", () => {
  assert.equal(heroSortOf("winRate"), "winRate")
  assert.equal(heroSortOf("popularity"), "name")
  assert.equal(heroSortOf(null), "name")
})

test("by name, heroes run under the first letter of their code", () => {
  const runs = heroRuns([hero("butterfly"), hero("airi"), hero("aleister")], "name", options())
  assert.deepEqual(shape(runs), [
    ["A", ["airi", "aleister"]],
    ["B", ["butterfly"]],
  ])
})

test("by difficulty, heroes run from easy to hard and the unrated ones close the list", () => {
  const runs = heroRuns([hero("raz", 9), hero("thane", 2), hero("airi", 5), hero("zill")], "difficulty", options())
  assert.deepEqual(shape(runs), [
    ["easy", ["thane"]],
    ["medium", ["airi"]],
    ["hard", ["raz"]],
    ["none", ["zill"]],
  ])
})

test("by tier, the strongest tier comes first and a tier's heroes follow their win rate", () => {
  const runs = heroRuns(
    [hero("a"), hero("b"), hero("c"), hero("d")],
    "tier",
    options({
      a: { tier: 1, winRate: 51 },
      b: { tier: 0, winRate: 49 },
      c: { tier: 1, winRate: 53 },
    }),
  )
  assert.deepEqual(shape(runs), [
    ["T0", ["b"]],
    ["T1", ["c", "a"]],
    ["none", ["d"]],
  ])
})

test("by win rate, the ranked heroes need no index card and the others close the list", () => {
  const runs = heroRuns(
    [hero("a"), hero("b"), hero("c")],
    "winRate",
    options({ a: { winRate: 48 }, b: { winRate: 52 } }),
  )
  assert.deepEqual(shape(runs), [
    [null, ["b", "a"]],
    ["none", ["c"]],
  ])
})

const prices = (entries: Record<string, Partial<HeroPrice>>) =>
  new Map(
    Object.entries(entries).map(([id, price]) => [
      id,
      { availability: "ON_SALE" as const, goldPrice: null, voucherPrice: null, ...price },
    ]),
  )
const priceWords = { NOT_OPEN: "closed", COMING_SOON: "soon", NOT_RELEASED: "abroad", unpriced: "no price" }

test("by gold, the cheapest heroes come first, a run for each amount, and the unsold and unpriced close the list", () => {
  const runs = heroRuns([hero("a"), hero("b"), hero("c"), hero("d"), hero("e"), hero("f")], "gold", {
    ...options(),
    prices: prices({
      a: { goldPrice: 18888, voucherPrice: 539 },
      b: { goldPrice: 13888, voucherPrice: 359 },
      c: { goldPrice: 18888, voucherPrice: 539 },
      d: { availability: "NOT_OPEN" },
      f: { availability: "NOT_RELEASED" },
    }),
    priceWords,
  })
  assert.deepEqual(shape(runs), [
    ["13888", ["b"]],
    ["18888", ["a", "c"]],
    ["closed", ["d"]],
    ["abroad", ["f"]],
    ["no price", ["e"]],
  ])
  assert.deepEqual(
    runs.map((run) => [run.labelKind, run.currency]),
    [
      ["price", "gold"],
      ["price", "gold"],
      ["word", undefined],
      ["word", undefined],
      ["word", undefined],
    ],
  )
})

test("by vouchers, heroes of one amount follow their gold price, and a hero sold only for gold has no voucher price", () => {
  const runs = heroRuns([hero("a"), hero("b"), hero("c")], "voucher", {
    ...options(),
    prices: prices({
      a: { goldPrice: 28888, voucherPrice: 599 },
      b: { goldPrice: 25888, voucherPrice: 599 },
      c: { goldPrice: 13888 },
    }),
    priceWords,
  })
  assert.deepEqual(shape(runs), [
    ["599", ["b", "a"]],
    ["no price", ["c"]],
  ])
})

test("by release, the newest heroes come first in a run for each year, a year-only date closes its year", () => {
  const day = (releasedOn: string, datePrecision: "DAY" | "MONTH" | "YEAR" = "DAY") => ({ releasedOn, datePrecision })
  const runs = heroRuns(
    [hero("airi"), hero("flowborn"), hero("yan"), hero("kaine"), hero("valhein"), hero("lauriel")],
    "release",
    {
      ...options(),
      releases: new Map([
        ["flowborn", day("2026-04-08")],
        ["yan", day("2026-11-01", "MONTH")],
        ["airi", day("2017-06-01", "MONTH")],
        ["kaine", day("2017-01-01", "YEAR")],
        ["lauriel", day("2017-09-12")],
      ]),
      undated: "Chưa rõ ngày",
    },
  )
  assert.deepEqual(
    runs.map((run) => [run.label, run.labelKind, run.heroes.map((h) => h.code)]),
    [
      ["2026", "year", ["yan", "flowborn"]],
      ["2017", "year", ["lauriel", "airi", "kaine"]],
      ["Chưa rõ ngày", "word", ["valhein"]],
    ],
  )
  assert.equal(heroSortOf("release"), "release")
})
