import assert from "node:assert/strict"
import { test } from "node:test"
import { countGames, feedScope } from "../src/lib/game-feed.ts"
import { heroRecords } from "../src/lib/hero-model.ts"
import {
  hasTiers,
  heroTier,
  readTierLane,
  tierPeriods,
  tierReason,
  tierRows,
  tierRule,
  tiersHref,
  type TierPart,
  type TierRow,
} from "../src/lib/hero-tiers.ts"
import { feedOf, five, twoStages, type TestGame } from "./fixtures/lineups.ts"

const vietnamese = (vi: string) => vi
let games = 0
/** A game blue wins with the hero named, both sides showing a ban; `series` is "s2" for the second stage. */
const game = (hero: string, extra: Partial<TestGame> = {}): TestGame => {
  games += 1
  return {
    id: `g${games}`,
    series: "s1",
    number: games,
    blue: { team: "x", picks: [hero, ...five("a").slice(1)], bans: ["feared"] },
    red: { team: "y", picks: five("b"), bans: ["hated"] },
    ...extra,
  }
}
const times = (count: number, make: () => TestGame) => Array.from({ length: count }, make)
const part = (list: TestGame[]): TierPart => {
  const feed = feedOf(list)
  return { records: heroRecords(feed), counted: countGames(feed.games) }
}
const heroOf = (rows: TierRow[], key: string) =>
  rows.flatMap(({ heroes }) => heroes).find(({ line }) => line.hero.key === key)

test("heroes have tiers from ten games that show their bans on", () => {
  assert.equal(hasTiers({ games: 40, shown: 9 }), false)
  assert.equal(hasTiers({ games: 40, shown: 10 }), true)
  assert.equal(heroTier({ seen: 9, wins: 9, losses: 0 }, { games: 40, shown: 9 }), null)
})

test("every hero seen stands in one tier, the strongest first", () => {
  const rows = tierRows(part([...times(19, () => game("often")), game("once")]))
  assert.deepEqual(
    rows.map(({ tier }) => tier),
    [0, 1, 2, 3, 4],
  )
  const listed = rows.flatMap(({ heroes }) => heroes.map(({ line }) => line.hero.key))
  assert.equal(new Set(listed).size, listed.length)
  assert.equal(heroOf(rows, "often")!.reading.tier, 0)
  assert.equal(heroOf(rows, "once")!.reading.tier, 3)
  // Seen as often as each other, the heroes that win come before those that lose.
  assert.ok(listed.indexOf("a2") < listed.indexOf("feared"))
  assert.ok(listed.indexOf("feared") < listed.indexOf("b1"))
})

test("a hero whose tier changed by more than chance is marked", () => {
  const rows = tierRows(part(times(20, () => game("new"))), part(times(20, () => game("old"))))
  assert.deepEqual(heroOf(rows, "new")!.move, { from: 4, to: 0 })
  assert.equal(heroOf(rows, "feared")!.move, null)
})

test("tiers are compared from twenty games on both sides on", () => {
  const rows = tierRows(part(times(20, () => game("new"))), part(times(19, () => game("old"))))
  assert.equal(heroOf(rows, "new")!.move, null)
})

test("only the parts with enough games that show their bans have tiers", () => {
  const second = (count: number) => times(count, () => game("late", { series: "s2" }))
  const periods = (late: number) =>
    tierPeriods(feedOf([...times(10, () => game("early")), ...second(late)], twoStages())).map(({ key }) => key)
  assert.deepEqual(periods(10), ["RR", "KO"])
  assert.deepEqual(periods(9), ["RR"])
})

test("the tiers of a part count its own games", () => {
  const feed = feedOf(
    [...times(10, () => game("early")), ...times(10, () => game("late", { series: "s2" }))],
    twoStages(),
  )
  const { feed: own } = feedScope(feed, "KO")
  const rows = tierRows({ records: heroRecords(own), counted: countGames(own.games) })
  assert.equal(heroOf(rows, "late")!.reading.tier, 0)
  assert.equal(heroOf(rows, "early"), undefined)
})

test("a tier says how much presence it takes, the last one under how much", () => {
  assert.equal(tierRule(0, vietnamese), "Có mặt từ khoảng 60% số ván")
  assert.equal(tierRule(4, vietnamese), "Có mặt dưới khoảng 5% số ván")
})

test("a hero its wins moved off the tier of its presence says so", () => {
  assert.equal(tierReason({ tier: 1, score: 3, byPresence: 1 }, vietnamese), null)
  assert.equal(tierReason({ tier: 0, score: 4, byPresence: 1 }, vietnamese), "Thắng nhiều nên lên từ T1")
  assert.equal(tierReason({ tier: 2, score: 2, byPresence: 1 }, vietnamese), "Thua nhiều nên xuống từ T1")
})

test("the tiers of a lane or a part have an address of their own", () => {
  const href = tiersHref("c", { lane: "MID", scope: "GROUP" })
  assert.equal(href, "/competitions/c?tab=stats&view=tiers&in=GROUP&lane=MID")
  assert.equal(readTierLane(new URL(href, "http://x").searchParams), "MID")
  assert.equal(tiersHref("c"), "/competitions/c?tab=stats&view=tiers")
})

test("a lane the address does not know narrows nothing", () => {
  assert.equal(readTierLane(new URLSearchParams("lane=river")), null)
})
