import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView, CorrectedGame, PublishedGame, SourceCorrection } from "@aov/community-contracts"
import { competitionWrongSources, correctedGames, matchOf, wrongSources } from "../src/lib/source-corrections.ts"

const vi = (vi: string) => vi
const PAGE = "https://liquipedia.net/arenaofvalor/Arena_of_Valor_World_Cup/2021"
const TEAMS = { oc: { name: "BR Overclock Esports", shortName: "OC" }, t3s: { name: "T3 Esports" } }
const point = (extra: Partial<SourceCorrection> = {}): SourceCorrection => ({
  sourceUrl: PAGE,
  fault: "PICK",
  teamId: "oc",
  written: { name: "Hayate" },
  correct: { name: "Valhein" },
  ...extra,
})

const game = (id: string, extra: Partial<CorrectedGame> = {}): CorrectedGame => ({
  id,
  seriesId: "s1",
  number: 1,
  corrections: [point()],
  ...extra,
})

test("the points of one page stand together under the name of its site", () => {
  const other = point({ sourceUrl: "https://example.com/a" })
  const sources = wrongSources([game("a", { corrections: [point(), other] }), game("b", { number: 2 })], TEAMS, vi)
  assert.deepEqual(
    sources.map(({ name, games, points }) => [name, games, points.map(({ key }) => key)]),
    [
      ["Liquipedia", 2, ["a:0", "b:0"]],
      ["example.com", 1, ["a:1"]],
    ],
  )
})

test("what nobody could verify stands apart from what a page has wrong", () => {
  const doubted = point({ correct: null, unsettled: true, note: "Không còn video." })
  const sources = wrongSources([game("a", { corrections: [doubted, point()] }), game("b")], TEAMS, vi)
  assert.deepEqual(
    sources.map(({ unsettled, games, points }) => [unsettled, games, points.map(({ key }) => key)]),
    [
      [false, 2, ["a:1", "b:0"]],
      [true, 1, ["a:0"]],
    ],
  )
})

test("the video of a point opens at its second", () => {
  const seen = { evidenceUrl: "https://www.youtube.com/watch?v=W-XllY3FG7Q", evidenceSecond: 8783 }
  const [source] = wrongSources([game("a", { corrections: [point(seen)] })], TEAMS, vi)
  assert.deepEqual(source?.points[0]?.video, {
    url: "https://www.youtube.com/watch?v=W-XllY3FG7Q&t=8783s",
    at: "2:26:23",
  })
})

test("a game names the heroes of its corrections as its catalog does", () => {
  const published = {
    id: "g",
    content: { seriesId: "s1", number: 2, sourceCorrections: [point({ written: { id: "h", name: "hayate" } })] },
    catalog: { heroes: [{ id: "h", name: "Hayate" }] },
  } as unknown as PublishedGame
  const [corrected] = correctedGames([published, { ...published, content: { seriesId: "s1" } } as PublishedGame])
  assert.equal(corrected?.corrections[0]?.written?.name, "Hayate")
  assert.equal(corrected?.corrections[0]?.correct?.name, "Valhein")
})

const view = {
  content: {
    teams: TEAMS,
    series: {
      s1: { teamAId: "oc", teamBId: "t3s", scheduledAt: "2021-06-20T10:00:00Z" },
      s2: { teamAId: "t3s", teamBId: "oc", scheduledAt: "2021-06-19T10:00:00Z" },
    },
  },
} as unknown as CompetitionView

test("the points of a competition follow its matches and their games", () => {
  const games = [game("late", { number: 2 }), game("early"), game("first", { seriesId: "s2", number: 3 })]
  const [source] = competitionWrongSources(view, games, vi)
  assert.deepEqual(
    source?.points.map(({ gameId }) => gameId),
    ["first", "early", "late"],
  )
})

test("a match is named by its two teams, and not at all once a team is gone", () => {
  assert.equal(matchOf(view, "s1"), "OC – T3 Esports")
  assert.equal(matchOf(view, "gone"), null)
})
