import assert from "node:assert/strict"
import { test } from "node:test"
import type { GameContent, Lane, TournamentPlacement } from "@aov/community-contracts"
import {
  championTeam,
  namesBestLineup,
  playedFive,
  strongerRivals,
  withBestLineup,
  withLineupPlayer,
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

/** A game of a final between "a" and "b"; `kda` gives the kills, deaths and assists recorded for some of the players. */
const finalGame = (mvp: string | null, kda: Record<string, [number, number, number]> = {}) => {
  const side = (code: "BLUE" | "RED", teamId: string) => ({
    side: code,
    teamId,
    bans: [],
    participants: LANES.map(({ code: lane }) => {
      const playerId = `${teamId}-${lane}`
      const [kills, deaths, assists] = kda[playerId] ?? [null, null, null]
      return { ...emptyParticipant(lane), playerId, stats: { kills, deaths, assists } }
    }),
  })
  return { mvpPlayerId: mvp, sides: [side("BLUE", "a"), side("RED", "b")] } as Pick<
    GameContent,
    "sides" | "mvpPlayerId"
  >
}
const rivalLanes = (...games: Pick<GameContent, "sides" | "mvpPlayerId">[]) =>
  strongerRivals(games, "a").map(({ lane, teamId, rival }) => [lane, teamId, rival.playerId, rival.mvps])

test("a runner-up with more game MVPs and the better KDA outdid the champion's player of that lane", () => {
  const lines = { "a-TOP": [2, 2, 2], "b-TOP": [4, 2, 6] } as Record<string, [number, number, number]>

  assert.deepEqual(rivalLanes(finalGame("b-TOP", lines), finalGame("a-MID", lines)), [["TOP", "b", "b-TOP", 1]])
})

test("more game MVPs with a worse KDA do not make a runner-up the stronger one", () => {
  assert.deepEqual(rivalLanes(finalGame("b-TOP", { "a-TOP": [4, 1, 6], "b-TOP": [4, 2, 6] })), [])
})

test("the game MVPs decide alone where a KDA is not recorded", () => {
  assert.deepEqual(rivalLanes(finalGame("b-TOP", { "a-TOP": [9, 0, 9] })), [["TOP", "b", "b-TOP", 1]])
  assert.deepEqual(rivalLanes(finalGame("b-TOP"), finalGame("a-TOP")), [])
})

test("another player takes the place of one in the line-up, and no other award changes", () => {
  const team = { id: "a", name: "Azure" }
  const awards = [
    { ...award("FMVP"), playerId: "sry" },
    ...withBestLineup([], team, [
      { id: "sry", name: "SRY" },
      { id: "pog", name: "PogPog" },
    ]),
  ]

  const next = withLineupPlayer(awards, "sry", { id: "b", name: "Bay" }, { id: "anne", name: "Anne" })

  assert.deepEqual(
    next.map(({ title, playerId, recipientName, teamId }) => [title, playerId, recipientName, teamId]),
    [
      ["FMVP", "sry", "Fish", undefined],
      ["Đội hình tiêu biểu", "anne", "Anne", "b"],
      ["Đội hình tiêu biểu", "pog", "PogPog", "a"],
    ],
  )
})
