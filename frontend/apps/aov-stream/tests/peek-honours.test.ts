import assert from "node:assert/strict"
import { test } from "node:test"
import type {
  CompetitionView,
  PrizeLine,
  RosterMembershipContent,
  SeriesContent,
  TournamentAward,
} from "@aov/community-contracts"
import { competitionAwards, finalsMvp, honoursOf, namesFinalsMvp, playerOfMatches } from "../src/lib/peek-honours.ts"
import { competition, on, type TestMatch } from "./fixtures/competition.ts"

const bracket: TestMatch[] = [
  { key: "s1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1), seriesId: "m-s1" },
  { key: "s2", a: "c", b: "d", score: [0, 3], scheduledAt: on(2), seriesId: "m-s2" },
  { key: "final", a: "a", b: "d", score: [2, 3], scheduledAt: on(3), seriesId: "m-final" },
]

const roster = (teamId: string, ...playerIds: string[]): RosterMembershipContent[] =>
  playerIds.map((playerId) => ({ tournamentId: "competition", teamId, playerId, status: "ACTIVE" }))

/**
 * A finished cup D won over A in the final, with `best` naming the best player of each match by its series, and the
 * awards and prize lines given.
 */
function cup({
  best = {},
  awards = [],
  prizes = [],
  type,
}: {
  best?: Record<string, string>
  awards?: TournamentAward[]
  prizes?: PrizeLine[]
  type?: string
} = {}): CompetitionView {
  const view = competition(bracket, {
    tournament: { status: "FINISHED", competitionType: type, awards },
    plan: { currency: "USD", prizes },
  })
  view.content.series = Object.fromEntries(
    Object.entries(best).map(([seriesId, mvpPlayerId]) => [seriesId, { mvpPlayerId } as SeriesContent]),
  )
  view.content.rosters = [...roster("a", "a1", "a2"), ...roster("d", "d1", "d2")]
  view.content.players = Object.fromEntries(
    ["a1", "a2", "d1", "d2"].map((id) => [id, { code: id, nickname: id.toUpperCase() }]),
  )
  return view
}

const award = (title: string, extra: Partial<TournamentAward> = {}): TournamentAward => ({
  title,
  recipientName: "",
  ...extra,
})

test("an award's title names the Finals MVP in either language, with or without tone marks", () => {
  for (const title of ["FMVP", "Finals MVP", "Final MVP", "MVP chung kết", "MVP Trận Chung Kết", "mvp tran chung ket"])
    assert.equal(namesFinalsMvp(title), true, title)
  for (const title of ["MVP", "MVP vòng bảng", "Best Jungler", "Tuyển thủ xuất sắc nhất tuần"])
    assert.equal(namesFinalsMvp(title), false, title)
})

test("an award for the best player of the grand final is the Finals MVP, one of a round or a season is not", () => {
  for (const title of ["MVP of the Grand Final", "Mykolor MVP of the Grand Final", "MVP of Pro League"])
    assert.equal(namesFinalsMvp(title), true, title)
  for (const title of ["(RPL) MVP of Quarter Finals", "(AOG) MVP of Semi Finals", "MVP of The Group Stage", "MVP King"])
    assert.equal(namesFinalsMvp(title), false, title)
})

test("the best player of the final is the Finals MVP, once the final names one", () => {
  assert.equal(finalsMvp(cup({ best: { "m-final": "d1", "m-s1": "a2" } })), "d1")
  assert.equal(finalsMvp(cup({ best: { "m-s1": "a2" } })), null)
  assert.equal(finalsMvp(cup({ best: { "m-final": "d1" }, type: "SHOWMATCH" })), null)
})

test("the awards list the Finals MVP of the final first where no award is titled so", () => {
  const listed = (view: CompetitionView) =>
    competitionAwards(view, "Finals MVP").map((item) => [item.title, item.playerId ?? null, item.teamId ?? null])
  assert.deepEqual(listed(cup({ best: { "m-final": "d1" }, awards: [award("Best Jungler", { playerId: "a1" })] })), [
    ["Finals MVP", "d1", "d"],
    ["Best Jungler", "a1", null],
  ])
  // An award titled so is the organizer's own, whoever it names.
  assert.deepEqual(listed(cup({ best: { "m-final": "d1" }, awards: [award("MVP chung kết", { playerId: "a1" })] })), [
    ["MVP chung kết", "a1", null],
  ])
  assert.deepEqual(listed(cup()), [])
})

test("a team's honours: its player who was Finals MVP with that award's money, then its awards in order", () => {
  const view = cup({
    best: { "m-final": "d1" },
    awards: [
      award("Best Jungler", { playerId: "a1", recipientName: "A1" }),
      award("FMVP", { playerId: "d1", recipientName: "D1", prizeUsd: 5000 }),
      award("Best Support", { playerId: "d2", recipientName: "D2" }),
      award("Fair play", { teamName: "Đội D", recipientName: "Đội D" }),
      award("Best fans", { teamId: "a", recipientName: "Đội A" }),
    ],
  })
  const d = honoursOf(view, { teamId: "d" })

  assert.deepEqual(
    d.map(({ kind, title, playerId, name }) => [kind, title, playerId, name]),
    [
      ["FMVP", "FMVP", "d1", "D1"],
      ["AWARD", "Best Support", "d2", "D2"],
      ["AWARD", "Fair play", null, "Đội D"],
    ],
  )
  assert.equal(d[0]!.award?.prizeUsd, 5000)
  assert.deepEqual(
    honoursOf(view, { teamId: "a" }).map((honour) => honour.title),
    ["Best Jungler", "Best fans"],
  )
})

test("a player's honours are the Finals MVP and the awards that name them", () => {
  const view = cup({
    best: { "m-final": "d1" },
    awards: [award("Best Support", { playerId: "d2", recipientName: "D2" }), award("Rookie", { playerId: "d1" })],
  })

  assert.deepEqual(
    honoursOf(view, { playerId: "d1" }).map(({ kind, title, award }) => [kind, title, award?.title ?? null]),
    [
      ["FMVP", "FMVP", null],
      ["AWARD", "Rookie", "Rookie"],
    ],
  )
  assert.deepEqual(honoursOf(view, { playerId: "a1" }), [])
})

test("an award that links no player goes to the player of the team its roster names so", () => {
  const view = cup({
    awards: [
      award("MVP tuần 6", { teamId: "d", recipientName: "d2" }),
      award("MVP tuần 5", { teamName: "Đội A", recipientName: "D2" }),
      award("Rookie", { recipientName: "Đ2" }),
    ],
  })

  assert.deepEqual(
    honoursOf(view, { playerId: "d2", teamId: "d" }).map((honour) => honour.title),
    ["MVP tuần 6", "Rookie"],
  )
  assert.deepEqual(
    honoursOf(view, { playerId: "d2" }).map((honour) => honour.title),
    ["Rookie"],
  )
  assert.deepEqual(
    honoursOf(view, { teamId: "d" }).map((honour) => honour.title),
    ["MVP tuần 6", "Rookie"],
  )
})

test("the Finals MVP takes the money of the award given for it, not of one naming someone else", () => {
  const given = cup({ best: { "m-final": "d1" }, awards: [award("FMVP", { recipientName: "d1", prizeUsd: 500 })] })
  const other = cup({ best: { "m-final": "d1" }, awards: [award("FMVP", { teamId: "d", recipientName: "D2" })] })

  assert.equal(honoursOf(given, { teamId: "d" })[0]!.award?.prizeUsd, 500)
  assert.deepEqual(
    honoursOf(other, { teamId: "d" }).map(({ kind, name, award }) => [kind, name, award?.recipientName ?? null]),
    [
      ["FMVP", "D1", null],
      ["AWARD", "D2", "D2"],
    ],
  )
})

test("an award titled Finals MVP stands for it while the final names no best player", () => {
  const view = cup({ awards: [award("MVP chung kết", { playerId: "d1", recipientName: "D1", prizeLocal: 10 })] })
  const [honour, ...rest] = honoursOf(view, { teamId: "d" })

  assert.equal(rest.length, 0)
  assert.equal(honour!.kind, "FMVP")
  assert.equal(honour!.name, "D1")
  assert.equal(honour!.award?.prizeLocal, 10)
})

test("matches a player was the best of leave out the final they were Finals MVP of", () => {
  const view = cup({ best: { "m-s1": "a2", "m-s2": "d1", "m-final": "d1" } })

  assert.equal(playerOfMatches(view, "d1"), 1)
  assert.equal(playerOfMatches(view, "a2"), 1)
  assert.equal(playerOfMatches(view, "a1"), 0)
})
