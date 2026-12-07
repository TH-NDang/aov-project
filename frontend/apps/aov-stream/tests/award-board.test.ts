import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView, Lane, RosterMembershipContent, TournamentAward } from "@aov/community-contracts"
import { awardGroups, titleLane } from "../src/lib/award-board.ts"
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
