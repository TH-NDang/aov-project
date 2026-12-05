import assert from "node:assert/strict"
import { test } from "node:test"
import type {
  CommunityProfile,
  CompetitionLineups,
  CompetitionParticipant,
  PageSlice,
  PublishedGame,
} from "@aov/community-contracts"
import {
  competitionPlayerNames,
  gamePlayerNames,
  lineupsPlayerNames,
  participantsPlayerNames,
  playerPageName,
} from "../src/lib/player-names.ts"
import { competition } from "./fixtures/competition.ts"

const withPlayers = () =>
  competition([{ key: "M1", a: "a", b: "b" }], {
    tournament: {
      awards: [{ title: "MVP", playerId: "p1", recipientName: "Lai Bâng", teamId: "a", teamName: "Saigon Phantom" }],
    },
  })

test("a competition names its players in capitals and keeps the rest of the record", () => {
  const view = withPlayers()
  view.content.players = { p1: { code: "lai-bang", nickname: "Lai Bâng", fullName: null } }

  const shown = competitionPlayerNames(view)

  assert.equal(shown.content.players.p1!.nickname, "LAI BÂNG")
  assert.equal(shown.content.players.p1!.code, "lai-bang")
  assert.equal(view.content.players.p1!.nickname, "Lai Bâng")
})

test("an award names its player in capitals and its team as written", () => {
  const award = competitionPlayerNames(withPlayers()).content.tournament.awards![0]!

  assert.equal(award.recipientName, "LAI BÂNG")
  assert.equal(award.teamName, "Saigon Phantom")
})

test("teams keep their names", () => {
  const shown = competitionPlayerNames(withPlayers())

  assert.equal(shown.content.teams.a!.name, "Đội A")
})

test("a competition of a list, which carries no players, stays without them", () => {
  const view = withPlayers()
  delete (view.content as Partial<typeof view.content>).players

  assert.equal(competitionPlayerNames(view).content.players, undefined)
})

test("a game names its players in capitals", () => {
  const view = withPlayers()
  const game = {
    id: "g1",
    players: { p1: { code: "lai-bang", nickname: "Lai Bâng" } },
    teams: {},
    tournament: view.content.tournament,
  } as unknown as PublishedGame

  const shown = gamePlayerNames(game)

  assert.equal(shown.players.p1!.nickname, "LAI BÂNG")
  assert.equal(shown.tournament.awards![0]!.recipientName, "LAI BÂNG")
})

test("the lineups of a competition name their players in capitals", () => {
  const answer: CompetitionLineups = { heroes: [], games: [], players: [{ id: "p1", name: "Lai Bâng" }, { id: "p2" }] }

  assert.deepEqual(lineupsPlayerNames(answer).players, [
    { id: "p1", name: "LAI BÂNG" },
    { id: "p2", name: undefined },
  ])
})

test("a page of participants writes only the players in capitals", () => {
  const item = (kind: CompetitionParticipant["kind"], name: string) => ({ kind, name }) as CompetitionParticipant
  const page: PageSlice<CompetitionParticipant> = {
    items: [item("PLAYER", "ProE"), item("TEAM", "Saigon Phantom"), item("PERSON", "Bình luận viên Hải")],
    totalElements: 3,
    page: 0,
    size: 24,
  }

  assert.deepEqual(
    participantsPlayerNames(page).items.map((entry) => entry.name),
    ["PROE", "Saigon Phantom", "Bình luận viên Hải"],
  )
})

test("a player's own page is named in capitals, a team's page as written", () => {
  const page = (kind: CommunityProfile["kind"], name: string) => ({ kind, content: { name } }) as CommunityProfile

  assert.equal(playerPageName(page("PLAYER", "Lai Bâng")).content!.name, "LAI BÂNG")
  assert.equal(playerPageName(page("TEAM", "Saigon Phantom")).content!.name, "Saigon Phantom")
})
