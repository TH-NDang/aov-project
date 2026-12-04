import assert from "node:assert/strict"
import { test } from "node:test"
import { competitionPodium } from "../src/lib/podium.ts"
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
