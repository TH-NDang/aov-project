import assert from "node:assert/strict"
import { test } from "node:test"
import type { GameContent, Lane, TournamentPlacement } from "@aov/community-contracts"
import {
  championTeam,
  namesBestLineup,
  playedFive,
  withBestLineup,
} from "../src/features/tournaments/model/best-lineup-model"
import { emptyParticipant, LANES } from "../src/features/tournaments/model/tournament-model"

const award = (title: string) => ({ title, recipientName: "Fish" })
const place = (at: string, teamId: string | null) => ({ place: at, teamId, teamName: teamId ?? "Team" })

/** One game of team "a", its players named by their lane from the top, against a team nobody is known of. */
const played = (...players: (string | null)[]): Pick<GameContent, "sides"> => {
  const side = (code: "BLUE" | "RED", teamId: string, ids: (string | null)[]) => ({
    side: code,
    teamId,
    bans: [],
    participants: LANES.map(({ code: lane }, index) => ({ ...emptyParticipant(lane), playerId: ids[index] ?? null })),
  })
  return { sides: [side("BLUE", "a", players), side("RED", "b", [])] }
}
const seats = (games: Pick<GameContent, "sides">[], teamId = "a") =>
  playedFive(games, teamId)?.map(({ lane, playerId, games: count }): [Lane, string, number] => [lane, playerId, count])

test("the player with the most games on a lane stands for it, in lane order", () => {
  const usual = played("sry", "pog", "fake", "erez", "difoxn")

  assert.deepEqual(seats([usual, usual, played("sry", "erez", "fake", "moop", "difoxn")]), [
    ["TOP", "sry", 3],
    ["JUNGLE", "pog", 2],
    ["MID", "fake", 3],
    ["DRAGON", "erez", 2],
    ["SUPPORT", "difoxn", 3],
  ])
})

test("a player who changed lanes stands once, on the lane they played most", () => {
  const games = [
    played("top", "jungle", "mid", "x", "support"),
    played("top", "jungle", "mid", "x", "support"),
    played("top", "x", "mid", "y", "support"),
    played("top", "x", "mid", "y", "support"),
    played("top", "x", "mid", "y", "support"),
  ]

  assert.deepEqual(
    seats(games)?.map(([lane, id]) => [lane, id]),
    [
      ["TOP", "top"],
      ["JUNGLE", "x"],
      ["MID", "mid"],
      ["DRAGON", "y"],
      ["SUPPORT", "support"],
    ],
  )
})

test("no five is told while a lane has nobody", () => {
  assert.equal(playedFive([played("top", "jungle", "mid", null, "support")], "a"), null)
  assert.equal(playedFive([played("top", "jungle", "mid", "dragon", "support")], "b"), null)
})

test("the champion is the one team linked at the first place", () => {
  const table = (...lines: TournamentPlacement[]) => championTeam(lines)

  assert.deepEqual(table(place("2", "b"), place(" 1 ", "a")), { id: "a", name: "a" })
  assert.equal(table(place("1", null)), null)
  assert.equal(table(place("1", "a"), place("1", "b")), null)
  assert.equal(championTeam(undefined), null)
})

test("a best line-up is known by its title in both languages, but for that of a week", () => {
  for (const title of ["Đội hình tiêu biểu", "Best Line-up", "All-Star Team", "Team of the Season"])
    assert.ok(namesBestLineup([award("FMVP"), award(title)]), title)
  for (const title of ["FMVP", "Best Line-up of Week 3", "Đội hình tiêu biểu tuần 2"])
    assert.ok(!namesBestLineup([award(title)]), title)
})

test("the five follow the awards already there, each linked to the player and the team", () => {
  const next = withBestLineup([award("FMVP")], { id: "a", name: "Azure" }, [{ id: "sry", name: "SRY" }])

  assert.deepEqual(next, [
    award("FMVP"),
    { title: "Đội hình tiêu biểu", playerId: "sry", recipientName: "SRY", teamId: "a", teamName: "Azure" },
  ])
})
