import assert from "node:assert/strict"
import { test } from "node:test"
import type { SideStats } from "@aov/community-contracts"
import { teamRecords } from "../src/lib/team-draft-model.ts"
import { byTeamFigure, isCharted, teamField, teamShape, teamSums, teamValue } from "../src/lib/team-figures.ts"
import { teamBeside, teamFigure, teamTold } from "../src/lib/team-figure-words.ts"
import { readTeamsOrder, teamsHref } from "../src/lib/teams-view.ts"
import { feedOf, five, type TestGame } from "./fixtures/lineups.ts"

const game = (id: string, blue: string, red: string, own?: SideStats, theirs?: SideStats): TestGame => ({
  id,
  series: "s1",
  seconds: 600,
  blue: { team: blue, picks: five("a"), ...(own ? { teamStats: own } : {}) },
  red: { team: red, picks: five("b"), ...(theirs ? { teamStats: theirs } : {}) },
})
const recordsOf = (games: TestGame[]) => teamRecords(feedOf(games))
const sumsOf = (games: TestGame[], teamId: string) =>
  teamSums(recordsOf(games).find((record) => record.teamId === teamId)!)

const full: SideStats = { kills: 12, gold: 50000, towers: 8, dragons: 3, slayers: 1 }
const short: SideStats = { kills: 6, gold: 44000, towers: 2, dragons: 1, slayers: 0 }

test("the figures of a team come from its games, those of both teams from both", () => {
  const sums = sumsOf([game("g1", "x", "y", full, short), game("g2", "y", "x", full, short)], "x")
  assert.equal(teamValue(sums, "lead"), 0)
  assert.equal(teamValue(sums, "kills"), 9)
  assert.equal(teamValue(sums, "given"), 9)
  assert.equal(teamValue(sums, "towers"), 5)
  assert.equal(teamValue(sums, "dragons"), 2)
  assert.equal(teamValue(sums, "slayers"), 0.5)
  assert.equal(teamValue(sums, "length"), 600)
  // 94,000 gold in twenty minutes.
  assert.equal(teamValue(sums, "gold"), 4700)
})

test("a game that does not know a figure is left out of it", () => {
  const sums = sumsOf(
    [game("g1", "x", "y", full, short), game("g2", "x", "y", { kills: 2 }, { gold: 1 }), game("g3", "x", "y")],
    "x",
  )
  assert.deepEqual(sums.lead, { sum: 6000, games: 1, over: 0 })
  assert.deepEqual(sums.kills, { sum: 14, games: 2, over: 0 })
  assert.deepEqual(sums.dragons, { sum: 3, games: 1, over: 0 })
  assert.equal(teamValue(sumsOf([game("g1", "x", "y")], "x"), "gold"), null)
})

test("teams stand in the order of a figure, those it is not told of behind", () => {
  const pairs = [1, 3, 5].map((team) =>
    game(`g${team}`, `t${team}`, `t${team + 1}`, { ...full, kills: team }, { ...short, kills: team + 1 }),
  )
  const field = teamField(recordsOf([...pairs, game("g7", "t7", "t8")]))
  const order = (figure: "kills" | "given") => byTeamFigure(field.members, figure).map(({ teamId }) => teamId)
  assert.deepEqual(order("kills").slice(0, 6), ["t6", "t5", "t4", "t3", "t2", "t1"])
  // Few kills given away come first: t2 gave one to t1.
  assert.equal(order("given")[0], "t2")
  const of = (teamId: string) => field.members.find((member) => member.teamId === teamId)!
  assert.equal(of("t7").places.kills, null)
  assert.equal(of("t6").places.kills!.of, 6)
  // Its one game was on the red side: the chart leaves out the corner of the other.
  assert.equal(of("t6").places.blue, null)
  assert.equal(isCharted(field, of("t6")), true)
  assert.deepEqual(teamShape(of("t6")).filter((level) => level == null).length, 1)
  assert.equal(isCharted(field, of("t7")), false)
})

test("a figure of a team says which way it goes and how it is worked out", () => {
  const vi = (words: string) => words
  const games = [game("g1", "x", "y", short, full), game("g2", "x", "y")]
  const sums = sumsOf(games, "x")
  assert.equal(teamFigure("lead", teamValue(sums, "lead"), "vi-VN"), "−6.000")
  assert.equal(teamFigure("lead", 6000, "vi-VN"), "+6.000")
  assert.equal(teamFigure("dragons", null, "vi-VN"), "–")
  assert.equal(teamFigure("length", 881.4, "vi-VN"), "14:41")
  assert.equal(teamFigure("won", 14 / 17, "vi-VN"), "82%")
  assert.deepEqual(teamTold(sums, "lead", 2, vi, "vi-VN"), {
    label: "Trung bình kém đối thủ 6.000 vàng",
    line: "Tổng chênh 6.000 vàng ÷ 1 ván có số cuối ván",
  })
  assert.deepEqual(teamTold(sums, "dragons", 2, vi, "vi-VN"), {
    label: "Trung bình lấy 1,0 Rồng mỗi ván",
    line: "1 Rồng ÷ 1 ván có số cuối ván",
  })
  assert.deepEqual(teamTold(sums, "length", 2, vi, "vi-VN"), {
    label: "Ván của đội dài trung bình 10:00",
    line: "20 phút ÷ 2 ván",
  })
})

test("what a team won is counted whole and by the side it stood on", () => {
  const won = (id: string, blue: string, red: string) => ({ ...game(id, blue, red), winner: "BLUE" as const })
  const games = ["g1", "g2", "g3", "g4"].map((id, index) => (index % 2 ? won(id, "y", "x") : won(id, "x", "y")))
  const sums = sumsOf(games, "x")
  const counts = [sums.won, sums.blue, sums.red].map(({ sum, games: of }) => [sum, of])
  assert.deepEqual(counts, [
    [2, 4],
    [2, 2],
    [0, 2],
  ])
  const vi = (words: string) => words
  assert.deepEqual(teamTold(sums, "blue", 4, vi, "vi-VN"), {
    label: "Thắng 100% số ván ở bên xanh",
    line: "Thắng 2 trong 2 ván",
  })
  const member = teamField(recordsOf(games)).members.find(({ teamId }) => teamId === "x")!
  assert.equal(teamBeside(member, "red", vi, "vi-VN"), "0/2 ván")
  assert.equal(teamBeside(member, "won", vi, "vi-VN"), "hạng 1")
  assert.equal(teamBeside(member, "towers", vi, "vi-VN"), null)
  // A team needs the games asked for before a figure is told of it, and half of them on a side.
  const places = (floor: number) =>
    teamField(recordsOf(games), floor).members.find(({ teamId }) => teamId === "x")!.places
  assert.deepEqual([places(4).won!.rank, places(4).blue!.rank, places(4).red!.rank], [1, 1, 1])
  assert.deepEqual([places(5).won, places(5).blue, places(5).red], [null, null, null])
})

test("the list of teams opens by the gold ahead, another order stands in the address", () => {
  assert.equal(teamsHref("c", "lead"), "/competitions/c?tab=stats&view=clubs")
  assert.equal(teamsHref("c", "given", "GROUP"), "/competitions/c?tab=stats&view=clubs&in=GROUP&by=given")
  assert.equal(readTeamsOrder(new URLSearchParams("by=towers")), "towers")
  assert.equal(readTeamsOrder(new URLSearchParams("by=kda")), "lead")
})
