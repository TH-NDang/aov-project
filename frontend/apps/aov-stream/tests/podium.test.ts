import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import { competitionPodium, finishOrder, finishPlaces, teamEnds } from "../src/lib/podium.ts"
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

/**
 * A finished competition of eight teams: a table A to H, then a double elimination of its first six. B wins it, C is
 * second, A third and F fourth; D and E go out together in the first round of the lower bracket, E's match last.
 */
const tableThenBracket = () => {
  const ranked = ["a", "b", "c", "d", "e", "f", "g", "h"]
  const table: TestMatch[] = ranked.slice(1).map((team, index) => ({
    key: `rr${index}`,
    a: ranked[index]!,
    b: team,
    score: [2, 1],
    scheduledAt: on(1),
  }))
  const po = (match: TestMatch): TestMatch => ({ stageCode: "PO", bestOf: 7, ...match })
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
  const rows = ranked.map((teamId, index) => ({
    teamId,
    rank: index + 1,
    played: 1,
    won: 0,
    lost: 0,
    gameWins: 0,
    gameLosses: 0,
    points: 0,
    tied: false,
  }))
  return competition([...table, ...bracket], {
    stages: [stage("RR", { format: "ROUND_ROBIN" }), stage("PO", { format: "DOUBLE_ELIMINATION", bestOf: 7 })],
    standings: [{ stageCode: "RR", complete: true, rows }] as CompetitionView["content"]["standings"],
    tournament: { status: "FINISHED" },
  })
}

test("teams stand in the order they finished: places, then how far they went, then their place in the table", () => {
  const view = tableThenBracket()
  assert.deepEqual(Object.fromEntries(finishPlaces(view)), { b: "1", c: "2", a: "3", f: "4" })
  // D and E went out in the same round, so D, fourth in the table, stands before E, fifth, though E went out last.
  assert.equal(["h", "e", "g", "d", "a", "f", "c", "b"].sort(finishOrder(view)).join(""), "bcafdegh")
})

test("a team's end says the bracket match it went out in, or its place in the table it went no further than", () => {
  const ends = teamEnds(tableThenBracket(), Date.parse("2026-12-01T00:00:00Z"))
  const read = (id: string) => {
    const end = ends.get(id)
    return end && [end.stage.code, end.ends, end.out?.match.key ?? null, end.round?.lane ?? null, end.rank]
  }
  assert.deepEqual(read("d"), ["PO", "out", "lr2", "lower", null])
  assert.deepEqual(read("e"), ["PO", "out", "lr1", "lower", null])
  assert.deepEqual(read("g"), ["RR", "out", null, null, 7])
  // The two finalists are the podium's to name.
  assert.equal(ends.has("b") || ends.has("c"), false)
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
