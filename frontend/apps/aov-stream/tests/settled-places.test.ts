import assert from "node:assert/strict"
import { test } from "node:test"
import { finishRanges } from "../src/lib/podium.ts"
import { settledPlaces } from "../src/lib/settled-places.ts"
import { competition, loserOf, on, stage, winnerOf, type TestMatch } from "./fixtures/competition.ts"
import { tableThenBracket } from "./fixtures/table-then-bracket.ts"

const settled = (...args: Parameters<typeof settledPlaces>) => Object.fromEntries(settledPlaces(...args))

test("while the bracket after a final table waits, the teams the table put out hold its lowest places", () => {
  const view = tableThenBracket({ status: "ONGOING", open: ["lr1", "lr2", "uf", "lsf", "lf", "gf"] })
  assert.deepEqual(settled(view, Date.parse(on(10))), { h: "8", g: "7" })
})

test("a team out of a bracket round shares its places at once, before the round's other match is over", () => {
  const view = tableThenBracket({ status: "ONGOING", open: ["lr1", "uf", "lsf", "lf", "gf"] })
  assert.deepEqual(settled(view, Date.parse(on(11))), { h: "8", g: "7", d: "5–6" })
})

test("round by round, the teams out of a bracket take the places above those out before them", () => {
  const view = tableThenBracket({ status: "ONGOING", open: ["lf", "gf"] })
  assert.deepEqual(settled(view, Date.parse(on(13))), { h: "8", g: "7", d: "5–6", e: "5–6", f: "4" })
})

test("the final's result on the last day places every team, though the competition is still edited as on", () => {
  const view = tableThenBracket({ status: "ONGOING", open: [] })
  view.content.tournament.endsOn = on(14).slice(0, 10)
  const places = settled(view, Date.parse(on(14)) + 5 * 3_600_000)
  assert.deepEqual([places.b, places.c, places.a, places.f], ["1", "2", "3", "4"])
  assert.equal(Object.keys(places).length, 8)
})

test("once the competition is over, every team has the place it finished in", () => {
  const view = tableThenBracket()
  assert.deepEqual(settledPlaces(view, Date.parse(on(20))), finishRanges(view, Date.parse(on(20))))
})

test("the match for third place sets its two teams in order, and a semifinal without one puts its loser at 3–4", () => {
  const withThird = competition([
    { key: "sf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
    { key: "sf2", a: "c", b: "d", score: [3, 2], scheduledAt: on(1) },
    { key: "p3", a: loserOf("sf1"), b: loserOf("sf2"), round: 2, score: [3, 0], scheduledAt: on(2) },
    { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, scheduledAt: on(3) },
  ])
  assert.deepEqual(settled(withThird, Date.parse(on(2)) + 3_600_000), { d: "4", b: "3" })
  const without = competition([
    { key: "sf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
    { key: "sf2", a: "c", b: "d", scheduledAt: on(2) },
    { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, scheduledAt: on(3) },
  ])
  assert.deepEqual(settled(without, Date.parse(on(1)) + 3_600_000), { b: "3–4" })
})

/** A Swiss stage of eight teams played to two wins over three rounds; `rounds` of them have their results. */
function swiss(rounds: number, last: TestMatch[] = []): ReturnType<typeof competition> {
  const played: TestMatch[][] = [
    [
      { key: "r1-1", a: "a", b: "b", score: [2, 0] },
      { key: "r1-2", a: "c", b: "d", score: [2, 1] },
      { key: "r1-3", a: "e", b: "f", score: [2, 0] },
      { key: "r1-4", a: "g", b: "h", score: [2, 1] },
    ],
    [
      { key: "r2-1", a: "a", b: "c", score: [2, 1] },
      { key: "r2-2", a: "e", b: "g", score: [2, 0] },
      { key: "r2-3", a: "b", b: "d", score: [2, 0] },
      { key: "r2-4", a: "f", b: "h", score: [2, 1] },
    ],
  ]
  const matches = played
    .slice(0, rounds)
    .flatMap((round, index) => round.map((match) => ({ ...match, round: index + 1, scheduledAt: on(index + 1) })))
  return competition(
    [...matches, ...last.map((match) => ({ ...match, round: 3, scheduledAt: on(3) }))].map((match) => ({
      ...match,
      bestOf: 3,
    })),
    { stages: [stage("SW", { format: "CUSTOM", bestOf: 3 })] },
  )
}

test("a losing record of a Swiss stage settles its places once the round that ends it is over for every team", () => {
  // After two rounds D and H are out at 0-2, whatever the third round brings.
  assert.deepEqual(
    settled(
      swiss(2, [
        { key: "r3-1", a: "c", b: "b" },
        { key: "r3-2", a: "g", b: "f" },
      ]),
      Date.parse(on(2)) + 7_200_000,
    ),
    {
      d: "7–8",
      h: "7–8",
    },
  )
  // B is out at 1-2, but how many teams share that record waits for the last match of the round.
  const half = swiss(2, [
    { key: "r3-1", a: "c", b: "b", score: [2, 0] },
    { key: "r3-2", a: "g", b: "f" },
  ])
  assert.deepEqual(settled(half, Date.parse(on(3)) + 1_800_000), { d: "7–8", h: "7–8" })
  const done = swiss(2, [
    { key: "r3-1", a: "c", b: "b", score: [2, 0] },
    { key: "r3-2", a: "g", b: "f", score: [2, 1] },
  ])
  assert.deepEqual(settled(done, Date.parse(on(3)) + 7_200_000), { d: "7–8", h: "7–8", b: "5–6", f: "5–6" })
})

test("once it is over, a team put out by a Swiss record keeps that place though no final table was stored", () => {
  const view = swiss(2, [
    { key: "r3-1", a: "c", b: "b", score: [2, 0] },
    { key: "r3-2", a: "g", b: "f", score: [2, 1] },
  ])
  const sw = view.content.plan.stages[0]!
  view.content.plan.stages.push({ ...sw, code: "PO", name: "PO", format: "SINGLE_ELIMINATION" })
  const playoffs: TestMatch[] = [
    { key: "sf1", a: "a", b: "g", score: [2, 1] },
    { key: "sf2", a: "e", b: "c", score: [2, 0] },
  ]
  const playoff = competition(
    [
      ...playoffs.map((match) => ({ ...match, stageCode: "PO", round: 1, bestOf: 3, scheduledAt: on(4) })),
      {
        key: "f",
        a: winnerOf("sf1"),
        b: winnerOf("sf2"),
        stageCode: "PO",
        round: 2,
        bestOf: 3,
        score: [2, 0] as [number, number],
        scheduledAt: on(5),
      },
    ],
    { stages: view.content.plan.stages },
  )
  const finished = {
    ...view,
    content: {
      ...view.content,
      tournament: { ...view.content.tournament, status: "FINISHED" },
      plan: { ...view.content.plan, matches: [...view.content.plan.matches, ...playoff.content.plan.matches] },
      resolved: [...view.content.resolved, ...playoff.content.resolved],
      teams: { ...view.content.teams, ...playoff.content.teams },
    },
  } as typeof view
  assert.deepEqual(settled(finished, Date.parse(on(6))), {
    a: "1",
    e: "2",
    g: "3–4",
    c: "3–4",
    b: "5–6",
    f: "5–6",
    d: "7–8",
    h: "7–8",
  })
})
