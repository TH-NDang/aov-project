import assert from "node:assert/strict"
import { test } from "node:test"
import type { Lane } from "@aov/community-contracts"
import { tally, type HeroLine } from "../src/lib/hero-model.ts"
import {
  fewPicksTitle,
  heroesHref,
  heroOrders,
  laneNote,
  namedLike,
  playsLane,
  readHeroesView,
  wonShare,
} from "../src/lib/heroes-view.ts"
import { statsPlace, STATS_KEYS } from "../src/lib/statistics-routes.ts"

const vi = (text: string) => text
const en = (_: string, text: string) => text
const paramsOf = (href: string) => new URL(href, "http://x").searchParams

const line = (name: string, picks: number, wins: number, bans: number): HeroLine => ({
  hero: { key: name, id: name, code: name, name, iconUrl: null },
  picks,
  wins,
  losses: picks - wins,
  bans,
  presence: picks + bans,
  seen: picks + bans,
  blue: tally([]),
  red: tally([]),
  lanes: [],
})
const names = (list: HeroLine[]) => list.map(({ hero }) => hero.name)

test("the heroes open by presence and of every lane, and the address names only their list", () => {
  assert.deepEqual(readHeroesView(new URLSearchParams()), { by: "presence", lane: null })
  assert.equal(heroesHref("c", {}), "/competitions/c?tab=stats&view=heroes")
})

test("what a reader chose is written into the address and read back, with the period counted", () => {
  const href = heroesHref("c", { by: "wins", lane: "JUNGLE" }, "GROUP.2")
  assert.deepEqual(readHeroesView(paramsOf(href)), { by: "wins", lane: "JUNGLE" })
  assert.equal(statsPlace(paramsOf(href)).scope, "GROUP.2")
  for (const key of paramsOf(href).keys()) assert.equal(key === "tab" || STATS_KEYS.includes(key), true, key)
})

test("an order or a lane nobody knows is left aside", () => {
  assert.deepEqual(readHeroesView(new URLSearchParams("by=luck&lane=RIVER")), { by: "presence", lane: null })
})

/** Of 100 games 40 show who was banned, or none does. */
const PARTLY = { games: 100, shown: 40 }
const UNSHOWN = { games: 100, shown: 0 }

test("heroes are ordered by presence and bans while some game shows its bans", () => {
  assert.deepEqual(heroOrders(PARTLY), ["presence", "tier", "picks", "wins", "bans"])
  assert.deepEqual(heroOrders(UNSHOWN), ["picks", "wins"])
})

test("heroes are ordered by tier once enough games show their bans", () => {
  assert.deepEqual(heroOrders({ games: 100, shown: 9 }), ["presence", "picks", "wins", "bans"])
})

test("without an order by presence the heroes open by picks, also where the address asks for bans", () => {
  const orders = heroOrders(UNSHOWN)
  assert.equal(readHeroesView(new URLSearchParams(), orders).by, "picks")
  assert.equal(readHeroesView(new URLSearchParams("by=bans"), orders).by, "picks")
  assert.equal(readHeroesView(new URLSearchParams("by=wins"), orders).by, "wins")
})

test("a hero belongs to a lane after five games there, or after a fifth of its picks", () => {
  const played = (games: number, picks: number) => playsLane({ lanes: [{ lane: "TOP" as Lane, games }], picks }, "TOP")
  assert.equal(played(5, 100), true)
  assert.equal(played(4, 100), false)
  assert.equal(played(1, 5), true)
  assert.equal(played(1, 6), false)
  assert.equal(playsLane({ lanes: [], picks: 0 }, "TOP"), false)
})

test("a hero is found by its name as a reader types it", () => {
  const heroes = [line("Y’bneth", 1, 0, 0), line("Điêu Thuyền", 1, 0, 0)]
  for (const search of ["ybneth", "y'bneth", "Y’B"])
    assert.deepEqual(names(namedLike(heroes, search)), ["Y’bneth"], search)
  assert.deepEqual(names(namedLike(heroes, "dieu thuyen")), ["Điêu Thuyền"])
  assert.deepEqual(namedLike(heroes, "zuka"), [])
  assert.equal(namedLike(heroes, "  ").length, 2)
})

test("the heroes with too few picks are told how many are enough", () => {
  const season = { games: 327, shown: 327 }
  assert.equal(fewPicksTitle(season, vi), "Dưới 17 lượt chọn, chưa đủ để so")
  assert.equal(fewPicksTitle(season, en), "Fewer than 17 picks, too few to compare")
})

test("a share of wins needs ten decided games", () => {
  assert.equal(wonShare({ wins: 9, losses: 0 }), null)
  assert.equal(wonShare({ wins: 9, losses: 1 }), "90%")
})

test("a lane's heroes are counted, the only one as one", () => {
  assert.deepEqual(laneNote(1, "SUPPORT", vi), {
    count: "1 tướng",
    rule: "Tướng chơi hỗ trợ từ 5 ván hoặc 20% lượt chọn",
    figures: "Số liệu tính mọi đường.",
  })
  assert.equal(laneNote(1, "SUPPORT", en).count, "1 hero")
  assert.equal(laneNote(15, "SUPPORT", en).count, "15 heroes")
})

test("the rule of a lane names it as a sentence does, keeping the capital of a name", () => {
  assert.match(laneNote(20, "JUNGLE", vi).rule, / chơi đi rừng /)
  assert.match(laneNote(9, "TOP", vi).rule, / chơi đường Caesar /)
  assert.match(laneNote(9, "TOP", en).rule, / picks in the Dark Slayer lane$/)
})
