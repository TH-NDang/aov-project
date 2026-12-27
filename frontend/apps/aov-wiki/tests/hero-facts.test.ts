import assert from "node:assert/strict"
import { test } from "node:test"
import type { HeroListItem, HeroPriceIndex, HeroRankingBoard, HeroReleaseIndex } from "../src/lib/hero-api.ts"
import { heroPrices, heroReleases, heroStandings } from "../src/lib/hero-facts.ts"

const listed = (hero: { id: string; holderId?: string; forms?: { id: string }[] }) => hero as unknown as HeroListItem
/** A hero that holds two forms, the forms as the library lists them, and a plain hero. */
const heroes = [
  listed({ id: "holder", forms: [{ id: "mage" }, { id: "marksman" }] }),
  listed({ id: "mage", holderId: "holder" }),
  listed({ id: "marksman", holderId: "holder" }),
  listed({ id: "plain" }),
]

test("a hero that holds forms stands where its first ranked form does", () => {
  const board = {
    snapshot: { code: "week" },
    entries: [
      { heroId: "marksman", winRate: 52.14, pickRate: 19.88, banRate: 30.58 },
      { heroId: "plain", winRate: 48, pickRate: 1, banRate: 0.1 },
    ],
  } as unknown as HeroRankingBoard
  const standings = heroStandings(board, heroes)
  assert.equal(standings.get("holder")?.winRate, 52.14)
  assert.equal(standings.get("plain")?.pickRate, 1)
  assert.equal(standings.has("mage"), false)
})

test("a ranking nobody has confirmed gives no hero a place", () => {
  const board = {
    snapshot: null,
    entries: [{ heroId: "plain", winRate: 50, pickRate: 1, banRate: 1 }],
  } as unknown as HeroRankingBoard
  assert.equal(heroStandings(board, heroes).size, 0)
  assert.equal(heroStandings(undefined, heroes).size, 0)
})

test("a form without a price of its own is sold at its hero's", () => {
  const shop = {
    prices: [
      { heroId: "holder", goldPrice: 18888 },
      { heroId: "mage", goldPrice: 13888 },
    ],
  } as unknown as HeroPriceIndex
  const prices = heroPrices(shop, heroes)
  assert.equal(prices.get("marksman")?.goldPrice, 18888)
  assert.equal(prices.get("mage")?.goldPrice, 13888)
  assert.equal(prices.has("plain"), false)
})

test("a hero that holds forms came out with the first of them", () => {
  const dated = {
    releases: [
      { heroId: "mage", releasedOn: "2025-03-01" },
      { heroId: "marksman", releasedOn: "2024-11-01" },
    ],
  } as unknown as HeroReleaseIndex
  assert.equal(heroReleases(dated, heroes).get("holder")?.releasedOn, "2024-11-01")
  assert.equal(heroReleases(dated, heroes).has("plain"), false)
})
