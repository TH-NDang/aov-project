import assert from "node:assert/strict"
import { test } from "node:test"
import type { PlayerPeers, PlayerStats } from "@aov/community-contracts"
import { lanePeers, peersText, peersTold, standingTold } from "../src/lib/standing.ts"
import { feedOf, five, type TestGame } from "./fixtures/lineups.ts"

const vi = (words: string) => words
const en = (_: string, words: string) => words
const seats = (team: number) => [1, 2, 3, 4, 5].map((lane) => `t${team}l${lane}`)
/** A jungler with this many kills and deaths a game; the rest of the team was not read. */
const jungler = (kills: number, deaths = 1): (PlayerStats | null)[] => [
  null,
  { kills, deaths, assists: 0 },
  null,
  null,
  null,
]

/** Ten teams in pairs, each pair five games: the jungler of team n kills n times a game. */
const season = (games = 5, teams = 10): TestGame[] =>
  Array.from({ length: teams / 2 }, (_, pair) =>
    Array.from({ length: games }, (_, index) => ({
      id: `g${pair}-${index}`,
      series: "s1",
      blue: { team: `t${pair * 2 + 1}`, picks: five("a"), players: seats(pair * 2 + 1), stats: jungler(pair * 2 + 1) },
      red: {
        team: `t${pair * 2 + 2}`,
        picks: five("b"),
        players: seats(pair * 2 + 2),
        stats: jungler(pair * 2 + 2, 2),
      },
    })),
  ).flat()

test("a player is set against those who play the same lane", () => {
  const peers = lanePeers(feedOf(season()), "t8l2")!
  assert.equal(peers.lane, "JUNGLE")
  assert.equal(peers.players, 10)
  assert.deepEqual(peers.kills, { below: 7, above: 2, middle: 5.5 })
  assert.deepEqual(peers.deaths, { below: 5, above: 0, middle: 1.5 })
})

test("too few games of a player or players of a lane set nobody against anybody", () => {
  assert.equal(lanePeers(feedOf(season(4)), "t8l2"), null)
  assert.equal(lanePeers(feedOf(season(5, 8)), "t8l2"), null)
  assert.equal(lanePeers(feedOf(season()), "t8l1"), null)
  assert.equal(lanePeers(feedOf(season()), "nobody"), null)
})

const peers = (below: number, above: number): PlayerPeers => {
  const standing = { below, above, middle: 2 }
  return { lane: "JUNGLE", players: 37, kills: standing, deaths: standing, assists: standing, kda: standing }
}

test("a standing is told in five steps, a word and the players it beats", () => {
  assert.deepEqual(standingTold(peers(27, 9), "kda", vi), {
    step: 4,
    word: "cao",
    share: 75,
    label: "Cao hơn 27 trong 36 người đi rừng khác",
  })
  assert.deepEqual(standingTold(peers(0, 36), "kills", en), {
    step: 1,
    word: "very low",
    share: 0,
    label: "Higher than 0 of the 36 other junglers",
  })
  assert.equal(standingTold(peers(36, 0), "assists", vi).step, 5)
  assert.equal(standingTold(peers(18, 18), "assists", vi).word, "trung bình")
  // 59.5% of 74 others: one short of the fourth step, so not 60%.
  const { step, share } = standingTold({ ...peers(44, 30), players: 75 }, "kda", vi)
  assert.deepEqual([step, share], [3, 59])
})

test("few deaths stand high", () => {
  assert.deepEqual(standingTold(peers(1, 35), "deaths", vi), {
    step: 5,
    word: "rất ít",
    share: 97,
    label: "Chết ít hơn 35 trong 36 người đi rừng khác",
  })
})

test("the others of a lane are counted in words", () => {
  assert.deepEqual(peersTold({ lane: "SUPPORT", players: 11 }, en), {
    label: "The 10 supports with at least 5 games read",
    line: "Only within a lane, as each lane has its own job",
  })
  assert.equal(peersText({ lane: "SUPPORT", players: 11 }, vi), "10 người chơi hỗ trợ")
})
