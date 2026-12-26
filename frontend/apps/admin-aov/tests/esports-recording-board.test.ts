import assert from "node:assert/strict"
import { test } from "node:test"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import {
  boardFilterOf,
  boardTotals,
  narrowBoard,
  nextPlace,
  recordingBoard,
  type BoardMatch,
  type BoardPart,
} from "../src/features/esports/model/recording-board"
import { completeGame, game, match, seat } from "./fixtures/match-records"

const NOW = Date.parse("2026-10-01T00:00:00Z")

/** Two matches: "s1" of 10 September with a whole and a bare game, "s2" of the 11th with one that lacks a spell. */
const matches = [
  match([2, 1], { scheduledAt: "2026-09-11T10:00:00Z" }, "s2"),
  match([1, 1], { scheduledAt: "2026-09-10T10:00:00Z" }, "s1"),
]
const of = (seriesId: string, id: string, entry: DocumentView<GameContent>) => ({
  ...entry,
  id,
  content: { ...entry.content, seriesId },
})
const withoutSpell = seat(completeGame(1, "a"), "RED", "TOP", { spell: { id: null, name: null } })
const games = [
  of("s1", "whole", completeGame(1, "a")),
  of("s1", "bare", game(2)),
  of("s2", "spell", withoutSpell),
  of("s2", "whole-2", completeGame(2, "b")),
]
const boardOf = (series = matches, entries = games, now = NOW) =>
  recordingBoard({ series, games: entries, year: 2026, now })

const ids = (board: readonly BoardMatch[]) => board.map(({ games: rows }) => rows.map(({ id }) => id))
const place = (found: ReturnType<typeof nextPlace>) => found && [found.record.id, found.number, found.step]

test("the matches of the board stand in the order they were played", () => {
  assert.deepEqual(
    boardOf().map(({ record }) => record.id),
    ["s1", "s2"],
  )
})

test("a game says whether a complete record needs anything more of it", () => {
  const complete = boardOf().flatMap((row) => row.games.map((entry) => [entry.id, entry.complete]))

  assert.deepEqual(complete, [
    ["whole", true],
    ["bare", false],
    ["spell", false],
    ["whole-2", true],
  ])
})

test("a part that is begun shows how much of it is there", () => {
  const spells = boardOf()[1]!.games[0]!.cells.spells

  assert.deepEqual([spells.status, spells.text, spells.step], ["partial", "9/10", "spells"])
})

test("a number the score counts but nobody recorded stands on the board", () => {
  assert.deepEqual(
    boardOf().map(({ missing }) => missing),
    [[], [3]],
  )
})

test("a match still to be played is left out, and one whose time has come is not", () => {
  const later = match(undefined, { scheduledAt: "2026-10-02T10:00:00Z" }, "later")
  const scored = match([2, 0], { scheduledAt: "2026-10-02T10:00:00Z" }, "scored")

  assert.deepEqual(
    boardOf([later, scored], []).map(({ record }) => record.id),
    ["scored"],
  )
})

test("narrowed to a part, the board keeps the games that lack it and drops the matches left empty", () => {
  const bareFirst = boardOf([matches[0]!], [of("s2", "whole-2", completeGame(2, "b"))])

  assert.deepEqual(ids(narrowBoard(boardOf(), "spells")), [["bare"], ["spell"]])
  assert.deepEqual(ids(narrowBoard(bareFirst, "spells")), [])
})

test("the games that need something include those nobody recorded", () => {
  const narrowed = narrowBoard(boardOf(), "MISSING")

  assert.deepEqual(ids(narrowed), [["bare"], ["spell"]])
  assert.deepEqual(narrowed[1]!.missing, [3])
})

test("narrowed to a team, the board keeps its matches alone", () => {
  const other = match([1, 0], { teamAId: "c", teamBId: "d" }, "s3")

  assert.deepEqual(
    narrowBoard(boardOf([...matches, other]), "ALL", "c").map(({ record }) => record.id),
    ["s3"],
  )
})

test("the totals count the games of each part and those nobody recorded", () => {
  const totals = boardTotals(boardOf())

  assert.deepEqual([totals.games, totals.complete, totals.absent, totals.filters.MISSING], [4, 2, 1, 3])
  assert.deepEqual(totals.parts.spells, { done: 2, total: 4 })
})

test("parts the period of the tournament does not record are not counted", () => {
  const old = recordingBoard({ series: matches, games, year: 2019, now: NOW })
  const none: BoardPart[] = ["spells", "enchantments", "arcana", "items"]

  assert.deepEqual(
    none.map((part) => boardTotals(old).parts[part].total),
    [0, 0, 0, 0],
  )
})

test("recording begins at the first game that needs something, on the step that records it", () => {
  assert.deepEqual(place(nextPlace(boardOf(), null))?.slice(0, 2), ["s1", 2])
  assert.deepEqual(place(nextPlace(boardOf(), "spells", { seriesId: "s1", number: 2 })), ["s2", 1, "spells"])
})

test("after the last game that needs something recording starts over, and never offers the game on screen", () => {
  assert.deepEqual(place(nextPlace(boardOf(), null, { seriesId: "s2", number: 3 }))?.slice(0, 2), ["s1", 2])

  const alone = boardOf([matches[1]!], [of("s1", "whole", completeGame(1, "a")), of("s1", "bare", game(2))])
  assert.equal(nextPlace(alone, null, { seriesId: "s1", number: 2 }), null)
})

test("a game nobody recorded is a place to go on with, without an id", () => {
  const found = nextPlace(boardOf(), null, { seriesId: "s2", number: 1 })

  assert.deepEqual([found?.number, found?.gameId], [3, null])
})

test("an unknown filter in a link shows every game", () => {
  assert.equal(boardFilterOf("SOMETHING"), "ALL")
  assert.equal(boardFilterOf("spells"), "spells")
})

test("a match without any video left lacks nothing only a video shows", () => {
  const [first, second] = [matches[1]!, matches[0]!]
  const marked = { ...first, content: { ...first.content, videoLost: true } }

  const totals = boardTotals(boardOf([marked, second]))

  assert.deepEqual(totals.parts.spells, { done: 2, total: 3 })
  assert.deepEqual(totals.parts.result, boardTotals(boardOf()).parts.result)
})
