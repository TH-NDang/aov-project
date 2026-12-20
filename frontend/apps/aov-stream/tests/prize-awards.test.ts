import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import { awardGroups } from "../src/lib/award-board.ts"
import { paidAward, prizeAwards } from "../src/lib/prize-awards.ts"
import { competition, on } from "./fixtures/competition.ts"

const line = (award: string, amount: number, each: "ROLE" | null = null) => ({
  place: null,
  award,
  amount,
  each,
  stageCode: null,
  leg: null,
  score: null,
})

/** A competition paying first place, a best line-up by the role and the Finals MVP, with the awards given so far. */
function paying(awards: object[] = []): CompetitionView {
  const view = competition([{ key: "f", a: "a", b: "b", scheduledAt: on(1) }], {
    plan: {
      prizes: [
        { ...line("", 1000), award: null, place: "1" },
        line("Đội hình tiêu biểu", 300, "ROLE"),
        line("MVP chung kết", 700),
      ],
    },
    tournament: { awards },
  })
  view.content.rosters = [
    { playerId: "p1", teamId: "a", lane: "MID" },
    { playerId: "p2", teamId: "b", lane: "TOP" },
  ] as unknown as CompetitionView["content"]["rosters"]
  return view
}

test("the awards the prize lines pay come with their seats, the Finals MVP first, before anybody is named", () => {
  assert.deepEqual(prizeAwards(paying(), "Finals MVP"), [
    { title: "MVP chung kết", pays: 700, finals: true, lineup: false, seats: 1, holders: [] },
    { title: "Đội hình tiêu biểu", pays: 300, finals: false, lineup: true, seats: 5, holders: [] },
  ])
})

test("the players of a line-up an award names take the seats of the lanes their roster gives them", () => {
  const view = paying([
    { title: "Đội hình tiêu biểu", playerId: "p1", recipientName: "One", teamId: "a" },
    { title: "Đội hình tiêu biểu", playerId: "p2", recipientName: "Two", teamId: "b" },
    { title: "MVP chung kết", playerId: "p1", recipientName: "One", teamId: "a" },
  ])
  const [finals, lineup] = prizeAwards(view, "Finals MVP")
  assert.deepEqual(
    finals!.holders.map(({ award }) => award.playerId),
    ["p1"],
  )
  assert.deepEqual(
    lineup!.holders.map(({ award, lane }) => [award.playerId, lane]),
    [
      ["p2", "TOP"],
      ["p1", "MID"],
    ],
  )
})

test("an award no prize line pays stays out of the prize money, one a line pays by its title stands in it", () => {
  const view = paying([
    { title: "MVP tuần · Tuần 1", playerId: "p2", recipientName: "Two", teamId: "b" },
    { title: "Đội hình tiêu biểu · Đường giữa", playerId: "p1", recipientName: "One", teamId: "a" },
  ])
  const groups = awardGroups(view, view.content.tournament.awards ?? [])
  assert.deepEqual(
    groups.map((group) => [group.title, paidAward(view, group)]),
    [
      ["MVP tuần · Tuần 1", false],
      ["Đội hình tiêu biểu", true],
    ],
  )
})
