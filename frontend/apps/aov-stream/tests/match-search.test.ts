import assert from "node:assert/strict"
import { test } from "node:test"
import { matchesBetween, versusSearch } from "../src/lib/match-search.ts"
import { competition, on } from "./fixtures/competition.ts"

test("a search with vs, v or a dash between two names asks for the matches of two teams", () => {
  assert.deepEqual(versusSearch("sgp vs fl"), ["sgp", "fl"])
  assert.deepEqual(versusSearch("SGP VS. FL"), ["SGP", "FL"])
  assert.deepEqual(versusSearch("saigon phantom v team flash"), ["saigon phantom", "team flash"])
  assert.deepEqual(versusSearch("sgp - fl"), ["sgp", "fl"])
  assert.equal(versusSearch("v gaming"), null)
  assert.equal(versusSearch("saigon phantom"), null)
  assert.equal(versusSearch("sgp vs"), null)
})

test("the matches between two teams are found by any of their names, in either order, what is next first", () => {
  const now = Date.parse(on(15))
  const view = competition([
    { key: "M1", a: "sgp", b: "fl", scheduledAt: on(2), score: [3, 1] },
    { key: "M2", a: "fl", b: "sgp", scheduledAt: on(9), score: [2, 3] },
    { key: "M3", a: "sgp", b: "fl", scheduledAt: on(20) },
    { key: "M4", a: "sgp", b: "vgm", scheduledAt: on(21) },
    { key: "M5", a: "bmg", b: "fl", scheduledAt: on(22) },
  ])
  view.content.teams.sgp = { code: "saigon-phantom", name: "Saigon Phantom", shortName: "SGP" }
  view.content.teams.fl = { code: "team-flash", name: "Team Flash", shortName: "FL", aliases: ["Flash Ca"] }
  const keys = (search: [string, string]) => matchesBetween([view], search, now).map(({ entry }) => entry.match.key)

  assert.deepEqual(keys(["sgp", "fl"]), ["M3", "M2", "M1"])
  assert.deepEqual(keys(["Team Flash", "Sài Gòn Phantom"]), ["M3", "M2", "M1"])
  assert.deepEqual(keys(["team flash", "saigon phantom"]), ["M3", "M2", "M1"])
  assert.deepEqual(keys(["flash ca", "saigon"]), ["M3", "M2", "M1"])
  assert.deepEqual(keys(["sgp", "talon"]), [])
})
