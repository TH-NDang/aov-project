import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView, Lane, RosterMembershipContent, TournamentAward } from "@aov/community-contracts"
import { awardGroups, awardWeek, awardWeeks, titleLane } from "../src/lib/award-board.ts"
import { competition } from "./fixtures/competition.ts"

/** A competition whose rosters give each player the lane written beside them. */
function withRosters(rows: [teamId: string, playerId: string, nickname: string, lane: Lane][]): CompetitionView {
  const view = competition([])
  view.content.rosters = rows.map(([teamId, playerId, , lane]): RosterMembershipContent => ({
    tournamentId: "competition",
    teamId,
    playerId,
    lane,
  }))
  view.content.players = Object.fromEntries(rows.map(([, id, nickname]) => [id, { code: id, nickname }]))
  return view
}

const award = (title: string, recipientName: string, extra: Partial<TournamentAward> = {}): TournamentAward => ({
  title,
  recipientName,
  ...extra,
})

const shape = (view: CompetitionView, awards: TournamentAward[]) =>
  awardGroups(view, awards).map(({ title, finals, lineup, awards: members }) => ({
    title,
    finals,
    lineup,
    members: members.map(({ award: { recipientName }, lane }) => `${recipientName}:${lane ?? "-"}`),
  }))

test("a title names a lane after its award in either language, by a short form too", () => {
  assert.deepEqual(titleLane("Đội hình tiêu biểu · Đường giữa"), { base: "Đội hình tiêu biểu", lane: "MID" })
  assert.deepEqual(titleLane("Team of the Season - Abyssal Dragon lane"), {
    base: "Team of the Season",
    lane: "DRAGON",
  })
  assert.deepEqual(titleLane("Đội hình tiêu biểu (đi rừng)"), { base: "Đội hình tiêu biểu", lane: "JUNGLE" })
  assert.deepEqual(titleLane("All-Star: SP"), { base: "All-Star", lane: "SUPPORT" })
  assert.equal(titleLane("Đội hình tiêu biểu tuần 6"), null)
  assert.equal(titleLane("MVP - Finals"), null)
})

test("the parts of a line-up titled by their lanes come together in lane order", () => {
  const view = withRosters([])
  const awards = [
    award("MVP chung kết", "Vit"),
    award("Đội hình tiêu biểu · Đường giữa", "Fish"),
    award("Đội hình tiêu biểu · Hỗ trợ", "Khang"),
    award("Đội hình tiêu biểu · Đường Caesar", "Vit"),
    award("MVP tuần 6", "Fish"),
  ]
  assert.deepEqual(shape(view, awards), [
    { title: "MVP chung kết", finals: true, lineup: false, members: ["Vit:-"] },
    { title: "Đội hình tiêu biểu", finals: false, lineup: true, members: ["Vit:TOP", "Fish:MID", "Khang:SUPPORT"] },
    { title: "MVP tuần 6", finals: false, lineup: false, members: ["Fish:-"] },
  ])
})

test("players of one title take their lanes from the roster, by the player or by the name in its team", () => {
  const view = withRosters([
    ["a", "a1", "Libr4", "TOP"],
    ["a", "a2", "Maris", "MID"],
    ["b", "b1", "Maris", "JUNGLE"],
    ["b", "b2", "Tama", "SUPPORT"],
  ])
  const awards = [
    award("Đội hình tiêu biểu tuần 6", "Tama", { teamId: "b" }),
    award("Đội hình tiêu biểu tuần 6", "Maris", { teamId: "a" }),
    award("Đội hình tiêu biểu tuần 6", "Someone"),
    award("Đội hình tiêu biểu tuần 6", "Libr4", { playerId: "a1" }),
  ]
  assert.deepEqual(shape(view, awards), [
    {
      title: "Đội hình tiêu biểu tuần 6",
      finals: false,
      lineup: true,
      members: ["Libr4:TOP", "Maris:MID", "Tama:SUPPORT", "Someone:-"],
    },
  ])
})

test("a line-up of five the rosters cannot place one a lane takes its lanes in the order it was listed", () => {
  const view = withRosters([
    ["a", "a1", "Vit", "TOP"],
    ["b", "b1", "Anne", "JUNGLE"],
    // A substitute the roster has in the dragon lane, who played mid that week.
    ["c", "c1", "HieuDuc", "DRAGON"],
    ["d", "d1", "DucTiep", "DRAGON"],
    ["e", "e1", "Khoa", "SUPPORT"],
  ])
  const week = ["Vit", "Anne", "HieuDuc", "DucTiep", "Khoa"].map((name, index) =>
    award("Best Line-up of the Week 2", name, { playerId: `${"abcde"[index]}1` }),
  )
  assert.deepEqual(shape(view, week)[0], {
    title: "Best Line-up of the Week 2",
    finals: false,
    lineup: true,
    members: ["Vit:TOP", "Anne:JUNGLE", "HieuDuc:MID", "DucTiep:DRAGON", "Khoa:SUPPORT"],
  })
  // Five players of a title that names no line-up keep what the rosters say.
  const rookies = week.map((one) => ({ ...one, title: "Tân binh xuất sắc" }))
  assert.equal(shape(view, rookies)[0]!.lineup, false)
})

test("several players of a title the roster gives one lane, or none, stay as the organizer listed them", () => {
  const view = withRosters([
    ["a", "a1", "One", "MID"],
    ["b", "b1", "Two", "MID"],
  ])
  const shared = [award("MVP tuần 1", "Two", { teamId: "b" }), award("MVP tuần 1", "One", { teamId: "a" })]
  assert.deepEqual(shape(view, shared)[0]!.members, ["Two:MID", "One:MID"])
  assert.equal(shape(view, shared)[0]!.lineup, false)
  const unknown = [award("Tân binh xuất sắc", "X"), award("Tân binh xuất sắc", "Y")]
  assert.equal(shape(view, unknown)[0]!.lineup, false)
})

test("a weekly award names its week and whether it names the best player or the best line-up", () => {
  assert.deepEqual(awardWeek("MVP of the Week 3"), { week: 3, best: "player" })
  assert.deepEqual(awardWeek("Player of The Week 12"), { week: 12, best: "player" })
  assert.deepEqual(awardWeek("MVP tuần 6"), { week: 6, best: "player" })
  assert.deepEqual(awardWeek("MVP of Week 9 (Playoffs)"), { week: 9, best: "player" })
  assert.deepEqual(awardWeek("Best Line-up of The Week 2"), { week: 2, best: "lineup" })
  assert.deepEqual(awardWeek("Best Lineup of Week 4"), { week: 4, best: "lineup" })
  assert.deepEqual(awardWeek("Team of the Week 1"), { week: 1, best: "lineup" })
  assert.deepEqual(awardWeek("Đội hình tiêu biểu tuần 5"), { week: 5, best: "lineup" })
  assert.equal(awardWeek("MVP of Swiss Stage Week 1"), null)
  assert.equal(awardWeek("MVP of The Group Stage 2 (Week 7)"), null)
  assert.equal(awardWeek("Best Jungle - Matchweek 3"), null)
  assert.equal(awardWeek("Finals MVP"), null)
})

test("weekly awards make one row a week, the latest first, the line-up in lane order", () => {
  const view = withRosters([
    ["x", "vit", "Vit", "TOP"],
    ["x", "fish", "Fish", "MID"],
    ["y", "khang", "Khang", "SUPPORT"],
  ])
  const groups = awardGroups(view, [
    award("Finals MVP", "Fish"),
    award("MVP of the Week 1", "Vit"),
    award("Team of the Week 1", "Khang"),
    award("Team of the Week 1", "Fish"),
    award("Team of the Week 1", "Vit"),
    award("MVP tuần 2", "Khang"),
  ])
  const { weeks, rest } = awardWeeks(groups)
  assert.deepEqual(
    rest.map(({ title }) => title),
    ["Finals MVP"],
  )
  assert.deepEqual(
    weeks.map(({ week, players, lineup }) => ({
      week,
      players: players.map(({ award: { recipientName } }) => recipientName),
      lineup: lineup.map(({ award: { recipientName }, lane }) => `${recipientName}:${lane}`),
    })),
    [
      { week: 2, players: ["Khang"], lineup: [] },
      { week: 1, players: ["Vit"], lineup: ["Vit:TOP", "Fish:MID", "Khang:SUPPORT"] },
    ],
  )
})
