import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionSlot, CompetitionView } from "@aov/community-contracts"
import { competitionPodium, finishOrder, finishPlaces, finishRanges, teamEnds } from "../src/lib/podium.ts"
import { competition, loserOf, on, stage, winnerOf, type TestMatch } from "./fixtures/competition.ts"

/** A double elimination of four teams: A wins it, C is second, B goes out in the lower final, D first. */
const bracket: TestMatch[] = [
  { key: "usf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
  { key: "usf2", a: "c", b: "d", score: [3, 2], scheduledAt: on(1) },
  { key: "uf", a: winnerOf("usf1"), b: winnerOf("usf2"), round: 2, score: [3, 0], scheduledAt: on(2) },
  { key: "lr1", a: loserOf("usf1"), b: loserOf("usf2"), round: 2, score: [3, 1], scheduledAt: on(2) },
  { key: "lf", a: loserOf("uf"), b: winnerOf("lr1"), round: 3, score: [3, 2], scheduledAt: on(3) },
  { key: "gf", a: winnerOf("uf"), b: winnerOf("lf"), round: 4, score: [4, 2], scheduledAt: on(4) },
]

const finished = (matches: TestMatch[], tournament: object = {}) =>
  competition(matches, {
    stages: [stage("PO", { format: "DOUBLE_ELIMINATION" })],
    tournament: { status: "FINISHED", ...tournament },
  })

test("the champion, the runner-up and the teams that went out last stand on the podium", () => {
  const podium = competitionPodium(finished(bracket))!
  assert.equal(podium.champion.winner.id, "a")
  assert.deepEqual(
    podium.places.map(({ place, team, out }) => [place, team.id, out?.match.key ?? null]),
    [
      [2, "c", null],
      [3, "b", "lf"],
      [4, "d", "lr1"],
    ],
  )
})

test("a final table gives the places when there is one", () => {
  const podium = competitionPodium(
    finished(bracket, {
      placements: [
        { place: "1", teamId: "a", teamName: "Đội A" },
        { place: "2", teamId: "c", teamName: "Đội C" },
        { place: "3–4", teamId: "d", teamName: "Đội D" },
      ],
    }),
  )!
  assert.deepEqual(
    podium.places.map(({ place, team }) => [place, team.id]),
    [
      [2, "c"],
      [3, "d"],
    ],
  )
})

test("teams that went out in the same round share no place on the podium", () => {
  const single = competition(
    [
      { key: "sf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
      { key: "sf2", a: "c", b: "d", score: [3, 2], scheduledAt: on(1) },
      { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, score: [3, 0], scheduledAt: on(2) },
    ],
    { tournament: { status: "FINISHED" } },
  )
  assert.deepEqual(
    competitionPodium(single)!.places.map(({ place, team }) => [place, team.id]),
    [[2, "c"]],
  )
})

test("a match for the third place gives the third and the fourth place where no final table does", () => {
  const view = competition(
    [
      { key: "sf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
      { key: "sf2", a: "c", b: "d", score: [3, 2], scheduledAt: on(1) },
      { key: "p3", a: loserOf("sf1"), b: loserOf("sf2"), round: 2, score: [3, 0], scheduledAt: on(2) },
      { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, score: [3, 2], scheduledAt: on(2) },
    ],
    { tournament: { status: "FINISHED" } },
  )
  assert.deepEqual(
    competitionPodium(view)!.places.map(({ place, team, out }) => [place, team.id, out?.match.key ?? null]),
    [
      [2, "c", null],
      [3, "b", null],
      [4, "d", "p3"],
    ],
  )
  assert.deepEqual(Object.fromEntries(finishPlaces(view)), { a: "1", c: "2", b: "3", d: "4" })
  assert.equal(["d", "b", "c", "a"].sort(finishOrder(view)).join(""), "acbd")
})

/** Eight teams in a final table that ranks them A to H, and the matches it counts. */
const ranked = ["a", "b", "c", "d", "e", "f", "g", "h"]
const tableMatches: TestMatch[] = ranked.slice(1).map((team, index) => ({
  key: `rr${index}`,
  a: ranked[index]!,
  b: team,
  score: [2, 1],
  scheduledAt: on(1),
}))
const finalTable = [
  {
    stageCode: "RR",
    complete: true,
    rows: ranked.map((teamId, index) => ({
      teamId,
      rank: index + 1,
      played: 1,
      won: 0,
      lost: 0,
      gameWins: 0,
      gameLosses: 0,
      points: 0,
      tied: false,
    })),
  },
] as CompetitionView["content"]["standings"]

/**
 * A finished competition of eight teams: a table A to H, then a double elimination of its first six. B wins it, C is
 * second, A third and F fourth; D and E go out together in the first round of the lower bracket, E's match last. While
 * it runs, the matches named `open` have no result yet.
 */
const tableThenBracket = ({ status = "FINISHED", open = [] as string[] } = {}) => {
  const po = ({ score, ...match }: TestMatch): TestMatch => ({
    stageCode: "PO",
    bestOf: 7,
    ...match,
    ...(open.includes(match.key) ? {} : { score }),
  })
  const bracket: TestMatch[] = [
    po({ key: "usf1", a: "a", b: "c", score: [4, 2], scheduledAt: on(10) }),
    po({ key: "usf2", a: "b", b: "d", score: [4, 1], scheduledAt: on(10) }),
    po({ key: "lr1", a: loserOf("usf1"), b: "e", round: 2, score: [4, 1], scheduledAt: "2026-11-11T09:00:00Z" }),
    po({ key: "lr2", a: loserOf("usf2"), b: "f", round: 2, score: [3, 4], scheduledAt: "2026-11-11T05:00:00Z" }),
    po({ key: "uf", a: winnerOf("usf1"), b: winnerOf("usf2"), round: 2, score: [3, 4], scheduledAt: on(12) }),
    po({ key: "lsf", a: winnerOf("lr1"), b: winnerOf("lr2"), round: 3, score: [4, 3], scheduledAt: on(12) }),
    po({ key: "lf", a: loserOf("uf"), b: winnerOf("lsf"), round: 4, score: [2, 4], scheduledAt: on(13) }),
    po({ key: "gf", a: winnerOf("uf"), b: winnerOf("lf"), round: 5, score: [4, 2], scheduledAt: on(14) }),
  ]
  return competition([...tableMatches, ...bracket], {
    stages: [stage("RR", { format: "ROUND_ROBIN" }), stage("PO", { format: "DOUBLE_ELIMINATION", bestOf: 7 })],
    standings: finalTable,
    tournament: { status },
  })
}

/** Where a team's end says it went out: the stage, how, the match and its lane, and its place in a table. */
const endOf = (ends: ReturnType<typeof teamEnds>, id: string) => {
  const end = ends.get(id)
  return end && [end.stage.code, end.ends, end.out?.match.key ?? null, end.round?.lane ?? null, end.rank]
}

test("teams stand in the order they finished: places, then how far they went, then their place in the table", () => {
  const view = tableThenBracket()
  assert.deepEqual(Object.fromEntries(finishPlaces(view)), { b: "1", c: "2", a: "3", f: "4" })
  // D and E went out in the same round, so D, fourth in the table, stands before E, fifth, though E went out last.
  assert.equal(["h", "e", "g", "d", "a", "f", "c", "b"].sort(finishOrder(view)).join(""), "bcafdegh")
})

test("every team of a finished competition takes a place, shared by teams out of the bracket in the same round", () => {
  const view = tableThenBracket()
  assert.deepEqual(Object.fromEntries(finishRanges(view, Date.parse(on(20)))), {
    b: "1",
    c: "2",
    a: "3",
    f: "4",
    d: "5–6",
    e: "5–6",
    g: "7",
    h: "8",
  })
})

test("before a competition ends, a team has only the place told for it", () => {
  const view = tableThenBracket({ status: "ONGOING", open: ["lf", "gf"] })
  assert.deepEqual(finishRanges(view, Date.parse(on(13))), finishPlaces(view))
})

test("a team's end says the bracket match it went out in, or its place in the table it went no further than", () => {
  const ends = teamEnds(tableThenBracket(), Date.parse("2026-12-01T00:00:00Z"))
  assert.deepEqual(endOf(ends, "d"), ["PO", "out", "lr2", "lower", null])
  assert.deepEqual(endOf(ends, "e"), ["PO", "out", "lr1", "lower", null])
  assert.deepEqual(endOf(ends, "g"), ["RR", "out", null, null, 7])
  // The two finalists are the podium's to name.
  assert.equal(ends.has("b") || ends.has("c"), false)
})

test("while the bracket after a final table is played, the teams the table put out say their place there", () => {
  const ends = teamEnds(tableThenBracket({ status: "ONGOING", open: ["lf", "gf"] }), Date.parse(on(13)))
  assert.deepEqual(endOf(ends, "g"), ["RR", "out", null, null, 7])
  assert.deepEqual(endOf(ends, "h"), ["RR", "out", null, null, 8])
  // The teams the table sent on are the bracket's: out of it, or still in it.
  assert.deepEqual(endOf(ends, "f"), ["PO", "out", "lsf", "lower", null])
  assert.deepEqual(
    ["a", "b", "c"].filter((id) => ends.has(id)),
    [],
  )
})

/** A running competition: the final table A to H, then a bracket whose sides wait for places of the table. */
const tableThenSeeds = (sides: CompetitionSlot[]) => {
  const pairs = Array.from({ length: sides.length / 2 }, (_, index): TestMatch => ({
    key: `q${index + 1}`,
    stageCode: "PO",
    a: sides[index * 2],
    b: sides[index * 2 + 1],
    scheduledAt: on(10),
  }))
  return competition([...tableMatches, ...pairs], {
    stages: [stage("RR", { format: "ROUND_ROBIN" }), stage("PO")],
    standings: finalTable,
  })
}
const seed = (value: number): CompetitionSlot => ({ type: "SEED", seed: value })

test("while a bracket waits for its seeds, only the places of a final table that no seed stands for are out", () => {
  const view = tableThenSeeds([seed(1), seed(4), seed(2), seed(3)])
  const ends = teamEnds(view, Date.parse(on(5)))
  assert.deepEqual(
    [...ends].map(([id, end]) => [id, end.ends, end.rank]),
    [
      ["e", "out", 5],
      ["f", "out", 6],
      ["g", "out", 7],
      ["h", "out", 8],
    ],
  )
})

test("while a bracket after a final table has a side no seed speaks for, nobody is out of the table", () => {
  const view = tableThenSeeds([seed(1), seed(4), seed(2), { type: "TBD" }])
  assert.equal(teamEnds(view, Date.parse(on(5))).size, 0)
})

test("a Swiss stage sends a team on or puts it out once it has the wins or the losses a majority of its rounds asks", () => {
  const swiss: TestMatch[] = [
    { key: "r1-1", a: "a", b: "b", round: 1, score: [2, 0], scheduledAt: on(1) },
    { key: "r1-2", a: "c", b: "d", round: 1, score: [2, 1], scheduledAt: on(1) },
    { key: "r2-1", a: "a", b: "c", round: 2, score: [2, 1], scheduledAt: on(2) },
    { key: "r2-2", a: "b", b: "d", round: 2, score: [0, 2], scheduledAt: on(2) },
    { key: "r3-1", a: "c", b: "d", round: 3, scheduledAt: on(3) },
  ]
  const view = competition(
    swiss.map((match) => ({ ...match, bestOf: 3 })),
    { stages: [stage("SW", { format: "CUSTOM", bestOf: 3 })] },
  )
  const ends = teamEnds(view, Date.parse(on(2)) + 6 * 3_600_000)
  assert.deepEqual(
    [...ends].map(([id, end]) => [id, end.ends]),
    [
      ["a", "through"],
      ["b", "out"],
    ],
  )
})

test("while a bracket is played, a team is out once it lost and has no match left in it", () => {
  const view = competition([
    { key: "sf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
    { key: "sf2", a: "c", b: "d", scheduledAt: on(2) },
    { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, scheduledAt: on(3) },
  ])
  const ends = teamEnds(view, Date.parse(on(1)) + 6 * 3_600_000)
  assert.deepEqual(
    [...ends].map(([id, end]) => [id, end.ends, end.out?.match.key]),
    [["b", "out", "sf1"]],
  )
})
