import assert from "node:assert/strict"
import { test } from "node:test"
import { teamJourney } from "../src/lib/bracket-journey.ts"
import { stageBracket } from "../src/lib/bracket-model.ts"
import { FALL_RUN, linkKey, trailLegs, wayLinks, type TrailMeasures } from "../src/lib/bracket-trail.ts"
import { competition, loserOf, on, winnerOf } from "./fixtures/competition.ts"

// Six teams as AOG Winter 2026 played them: two upper semifinals, their losers meet the 5th and 6th seeds.
const view = competition([
  { key: "u1", a: "sgp", b: "bme", score: [4, 2], scheduledAt: on(1) },
  { key: "u2", a: "fpl", b: "fl", score: [4, 1], scheduledAt: on(1) },
  { key: "uf", a: winnerOf("u1"), b: winnerOf("u2"), score: [3, 4], scheduledAt: on(3) },
  { key: "l1", a: loserOf("u1"), b: "gam", score: [4, 1], scheduledAt: on(2) },
  { key: "l2", a: loserOf("u2"), b: "box", score: [3, 4], scheduledAt: on(2) },
  { key: "ls", a: winnerOf("l1"), b: winnerOf("l2"), score: [4, 3], scheduledAt: on(3) },
  { key: "lf", a: loserOf("uf"), b: winnerOf("ls"), score: [2, 4], scheduledAt: on(5) },
  { key: "gf", a: winnerOf("uf"), b: winnerOf("lf"), scheduledAt: on(7) },
])
const layout = stageBracket(view, "KO")
const CARD = 200
const GAP = 36
const measures: TrailMeasures = { card: CARD, gap: GAP, height: 94, head: 24, top: (stop) => stop.node.row * 112 }
const legs = (team: string) => trailLegs(teamJourney(layout, team), measures)
const columnOf = (key: string) => layout.nodes.find((node) => node.entry.match.key === key)!.column
const xs = (d: string) => [...d.matchAll(/[MH](-?[\d.]+)/g)].map((found) => Number(found[1]))

test("a team that falls to a lower round of the same column steps out the back, runs down and turns back in", () => {
  assert.equal(columnOf("u1"), columnOf("l1"))
  const [fall] = legs("bme")
  const back = columnOf("u1") * (CARD + GAP) + CARD
  assert.equal(fall!.fell, true)
  assert.match(fall!.d, /^M[\d.]+ [\d.]+H[\d.]+V[\d.]+H[\d.]+$/)
  assert.deepEqual(xs(fall!.d), [back, back + FALL_RUN, back])
})

test("a fall to a later column leaves by the back and runs down just before the card it falls into", () => {
  assert.equal(columnOf("lf"), columnOf("uf") + 1)
  const fall = legs("sgp").find((leg) => leg.key === "lf")!
  const back = columnOf("uf") * (CARD + GAP) + CARD
  const front = columnOf("lf") * (CARD + GAP)
  assert.equal(fall.fell, true)
  assert.deepEqual(xs(fall.d), [back, front - FALL_RUN, front])
})

test("a step a team won lies on its connector: out of the middle of the card, turning in the middle of the gap", () => {
  const way = legs("bme").find((leg) => leg.key === "ls")!
  const l1 = layout.nodes.find((node) => node.entry.match.key === "l1")!
  const middle = l1.row * 112 + 24 + (94 - 24) / 2
  const front = columnOf("ls") * (CARD + GAP)
  assert.equal(way.fell, false)
  assert.ok(way.d.startsWith(`M${CARD} ${middle}H`))
  assert.deepEqual(xs(way.d), [CARD, front - GAP / 2, front])
})

test("the way lies on the connectors of the steps it won, never on a fall", () => {
  assert.deepEqual([...wayLinks(teamJourney(layout, "bme"))], ["l1:ls", "ls:lf", "lf:gf"])
  assert.deepEqual([...wayLinks(teamJourney(layout, "sgp"))], ["u1:uf"])
  const linked = new Set(layout.links.map((link) => linkKey(link.from.entry.match.key, link.to.entry.match.key)))
  for (const key of wayLinks(teamJourney(layout, "bme"))) assert.ok(linked.has(key), key)
})
