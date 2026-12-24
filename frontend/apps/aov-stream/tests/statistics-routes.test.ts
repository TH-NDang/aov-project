import assert from "node:assert/strict"
import { test } from "node:test"
import { STATS_KEYS, statsBehind, statsHref, statsPanel, statsPlace } from "../src/lib/statistics-routes.ts"

const placeOf = (href: string) => statsPlace(new URL(href, "http://x").searchParams)
const star = { key: "star", id: "id", code: "star", name: "Star", iconUrl: null }

test("the statistics open on their overview", () => {
  assert.equal(statsHref("c"), "/competitions/c?tab=stats")
  assert.equal(statsHref("c", { part: "overview" }), "/competitions/c?tab=stats")
  assert.equal(placeOf(statsHref("c")).part, "overview")
})

test("every hero has a list of its own", () => {
  assert.equal(statsHref("c", { part: "heroes" }), "/competitions/c?tab=stats&view=heroes")
  assert.equal(statsHref("c", { part: "mvps", scope: "GROUP" }), "/competitions/c?tab=stats&view=mvps&in=GROUP")
  assert.equal(placeOf(statsHref("c", { part: "heroes" })).part, "heroes")
})

test("the heroes in tiers open in a panel over the statistics", () => {
  const params = new URL(statsHref("c", { part: "tiers", scope: "GROUP" }), "http://x").searchParams
  assert.equal(statsPanel(params), "tiers")
  params.set("lane", "MID")
  assert.equal(statsBehind("c", params), "/competitions/c?tab=stats&in=GROUP")
})

test("every player in numbers opens in a panel over the statistics", () => {
  const href = statsHref("c", { part: "players", scope: "GROUP" })
  assert.equal(href, "/competitions/c?tab=stats&view=players&in=GROUP")
  const params = new URL(href, "http://x").searchParams
  assert.equal(statsPanel(params), "players")
  assert.equal(statsBehind("c", params), "/competitions/c?tab=stats&in=GROUP")
})

test("a part is named in the address and read back", () => {
  assert.equal(statsHref("c", { part: "teams" }), "/competitions/c?tab=stats&view=teams")
  assert.equal(placeOf(statsHref("c", { part: "teams" })).part, "teams")
  assert.equal(placeOf("/competitions/c?tab=stats&view=unknown").part, "overview")
  assert.equal(placeOf("/competitions/c?tab=stats&view=highlights").part, "overview")
})

test("a hero has a page of its own among the heroes", () => {
  const href = statsHref("c", { hero: star, part: "teams" })
  assert.equal(href, "/competitions/c?tab=stats&hero=star")
  assert.deepEqual([placeOf(href).part, placeOf(href).hero], ["heroes", "star"])
})

test("a hero named beside another part opens its page among the heroes", () => {
  const open = placeOf("/competitions/c?tab=stats&view=teams&hero=star&club=t")
  assert.deepEqual([open.part, open.hero, open.team], ["heroes", "star", null])
})

test("a team is named among the teams alone", () => {
  assert.equal(placeOf("/competitions/c?tab=stats&club=t").team, null)
  assert.equal(placeOf("/competitions/c?tab=stats&view=highlights&club=t").team, null)
})

test("a team has a page of its own among the teams, which a question about a team does not open", () => {
  assert.equal(placeOf(statsHref("c", { part: "teams", team: "t" })).team, "t")
  assert.equal(placeOf(statsHref("c", { question: { team: "t" } })).team, null)
})

test("the games of a hero or a team open in its place", () => {
  assert.deepEqual(placeOf(statsHref("c", { hero: star, list: "bans" })).list, "bans")
  assert.deepEqual(placeOf(statsHref("c", { part: "teams", team: "t", list: "games" })).list, "games")
  assert.equal(statsHref("c", { part: "teams", list: "games" }), "/competitions/c?tab=stats&view=teams")
})

test("every hero that stood beside a hero, or against it, opens on a page of the hero's own", () => {
  assert.equal(statsHref("c", { hero: star, list: "with" }), "/competitions/c?tab=stats&hero=star&list=with")
  assert.equal(placeOf(statsHref("c", { hero: star, list: "against" })).list, "against")
})

test("the game chosen in the season of a team stands in the address of the team", () => {
  const href = statsHref("c", { part: "teams", team: "t", game: "g" })
  assert.equal(href, "/competitions/c?tab=stats&view=teams&club=t&game=g")
  assert.equal(placeOf(href).game, "g")
})

test("a chosen game stands in no address but that of a team", () => {
  assert.equal(statsHref("c", { part: "teams", game: "g" }), "/competitions/c?tab=stats&view=teams")
  assert.equal(statsHref("c", { hero: star, game: "g" }), "/competitions/c?tab=stats&hero=star")
  assert.equal(placeOf("/competitions/c?tab=stats&view=teams&game=g").game, null)
  assert.equal(placeOf("/competitions/c?tab=stats&hero=star&game=g").game, null)
})

test("another team, another part and another list of a team open without the game chosen before", () => {
  const open = placeOf(statsHref("c", { part: "teams", team: "t", game: "g" }))
  assert.equal(placeOf(statsHref("c", { part: open.part, team: "u" })).game, null)
  assert.equal(placeOf(statsHref("c", { part: "games" })).game, null)
  assert.equal(placeOf(statsHref("c", { part: open.part, team: "t", list: "games" })).game, null)
})

test("a question opens its games with everything it asks, only to be read", () => {
  const href = statsHref("c", { question: { pick: [star], won: true, max: 9 }, sort: "short" })
  assert.equal(href, "/competitions/c?tab=stats&view=found&pick=star&result=win&max=9&sort=short")
})

test("a question asked in the search stays there, where it can be changed", () => {
  const href = statsHref("c", { part: "games", question: { pick: [star] } })
  assert.equal(href, "/competitions/c?tab=stats&view=games&pick=star")
})

test("the order games come in anyway is not named in the address", () => {
  assert.equal(
    statsHref("c", { hero: star, list: "picks", sort: "new" }),
    "/competitions/c?tab=stats&hero=star&list=picks",
  )
})

test("the period counted goes along", () => {
  assert.equal(placeOf(statsHref("c", { part: "heroes", scope: "GROUP.2" })).scope, "GROUP.2")
})

test("the tab owns every key its addresses write", () => {
  const href = statsHref("c", {
    part: "teams",
    team: "t",
    game: "g",
    list: "games",
    scope: "GROUP",
  })
  for (const key of new URL(href, "http://x").searchParams.keys())
    assert.equal(key === "tab" || STATS_KEYS.includes(key), true, key)
})

test("what is open over the statistics, and what stays behind it", () => {
  const at = (query: string) => new URLSearchParams(query)
  assert.equal(statsPanel(at("tab=stats")), null)
  assert.equal(statsPanel(at("tab=stats&view=heroes")), "heroes")
  assert.equal(statsPanel(at("tab=stats&view=mvps")), "mvps")
  assert.equal(statsPanel(at("tab=stats&view=clubs")), "clubs")
  assert.equal(statsPanel(at("tab=stats&view=teams")), null)
  assert.equal(statsPanel(at("tab=stats&hero=rouie&list=bans")), "hero")
  assert.equal(statsPanel(at("tab=stats&view=teams&club=t1")), "team")
  assert.equal(statsPanel(at("tab=stats&view=games&pick=rouie")), "games")
  assert.equal(statsPanel(at("tab=stats&view=found&pick=rouie")), "found")
  assert.equal(
    statsBehind("c", at("tab=stats&view=heroes&by=wins&as=table&lane=MID&in=GROUP")),
    "/competitions/c?tab=stats&in=GROUP",
  )
  assert.equal(
    statsBehind("c", at("tab=stats&hero=rouie&list=bans&sort=old&in=GROUP")),
    "/competitions/c?tab=stats&in=GROUP",
  )
  assert.equal(
    statsBehind("c", at("tab=stats&view=games&pick=rouie&lane=MID&in=GROUP")),
    "/competitions/c?tab=stats&in=GROUP",
  )
  assert.equal(statsBehind("c", at("tab=stats&view=found&team=t1&result=win&sort=long")), "/competitions/c?tab=stats")
  assert.equal(statsBehind("c", at("tab=stats&view=teams&club=t1&list=games")), "/competitions/c?tab=stats")
})

test("a player's page can open with one of its rows, which leaves with the page", () => {
  const href = statsHref("c", { player: "ann", row: "hero-star" })
  assert.equal(href, "/competitions/c?tab=stats&profile=ann&row=hero-star")
  assert.deepEqual([placeOf(href).player, placeOf(href).row], ["ann", "hero-star"])
  assert.equal(placeOf("/competitions/c?tab=stats&row=hero-star").row, null)
  assert.equal(statsBehind("c", new URL(href, "http://x").searchParams), "/competitions/c?tab=stats")
})

test("the page of a player or a team names who they are set against, and leaves with it", () => {
  assert.equal(statsHref("c", { player: "p1", versus: "p2" }), "/competitions/c?tab=stats&profile=p1&beside=p2")
  assert.equal(
    statsHref("c", { part: "teams", team: "t1", versus: "t2" }),
    "/competitions/c?tab=stats&view=teams&club=t1&beside=t2",
  )
  assert.equal(statsHref("c", { part: "players", versus: "p2" }), "/competitions/c?tab=stats&view=players")
  assert.equal(statsPlace(new URLSearchParams("tab=stats&profile=p1&beside=p2")).versus, "p2")
  assert.equal(
    statsBehind("c", new URLSearchParams("tab=stats&profile=p1&beside=p2&in=GROUP")),
    "/competitions/c?tab=stats&in=GROUP",
  )
})
