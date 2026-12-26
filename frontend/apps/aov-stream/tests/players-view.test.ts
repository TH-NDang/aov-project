import assert from "node:assert/strict"
import { test } from "node:test"
import { emptyTally, type PlayerLine } from "../src/lib/end-stats.ts"
import type { LaneMember } from "../src/lib/lane-field.ts"
import { orderPlayers, playersHref, playersOrders, readPlayersView } from "../src/lib/players-view.ts"

const at = (query: string) => new URLSearchParams(query)

test("the list is ordered by score first where players have one, else by KDA", () => {
  assert.equal(playersOrders(true)[0], "score")
  assert.equal(playersOrders(false)[0], "kda")
  assert.deepEqual(readPlayersView(at(""), true), { by: "score", lane: null })
  assert.deepEqual(readPlayersView(at("by=score"), false), { by: "kda", lane: null })
  assert.deepEqual(readPlayersView(at("by=dealt&lane=MID"), true), { by: "dealt", lane: "MID" })
  assert.deepEqual(readPlayersView(at("by=height&lane=MOON"), true), { by: "score", lane: null })
})

test("an address keeps the order that is not the first one, the lane and the period", () => {
  assert.equal(playersHref("c", { by: "score", lane: null }, true), "/competitions/c?tab=stats&view=players")
  assert.equal(playersHref("c", { by: "kda", lane: null }, false), "/competitions/c?tab=stats&view=players")
  assert.equal(
    playersHref("c", { by: "kda", lane: "MID" }, true, "GROUP"),
    "/competitions/c?tab=stats&view=players&in=GROUP&by=kda&lane=MID",
  )
})

test("by score, players without one come after the others, by their KDA", () => {
  const line = (playerId: string, kills: number): PlayerLine => ({
    playerId,
    teamId: null,
    tally: { ...emptyTally(), games: 5, scored: 5, kills, deaths: 1 },
  })
  const score = (value: number) => ({ score: { value } }) as LaneMember
  const scores = new Map([
    ["low", score(2)],
    ["high", score(9)],
  ])
  const lines = [line("none", 1), line("low", 9), line("many", 5), line("high", 1)]
  const order = (by: "score" | "kills") => orderPlayers(lines, by, 5, scores).map(({ playerId }) => playerId)
  assert.deepEqual(order("score"), ["high", "low", "many", "none"])
  assert.deepEqual(order("kills"), ["low", "many", "none", "high"])
})
