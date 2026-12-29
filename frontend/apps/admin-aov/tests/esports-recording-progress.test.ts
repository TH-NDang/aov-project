import assert from "node:assert/strict"
import { test } from "node:test"
import type { GameContent, Lane, Participant, Side } from "@aov/community-contracts"
import { DRAFT_ORDER } from "../src/features/esports/model/draft"
import { bansPerSide, recordingProgress, videoExcused } from "../src/features/esports/model/recording-progress"
import { completeGame, game, match, seat } from "./fixtures/match-records"

test("recording progress separates required data, source-dependent loadouts and the confirmed state", () => {
  const pick = (name: string) => ({ id: null, name })
  const seat = (lane: string, index: number, extra: Record<string, unknown> = {}) => ({
    playerId: `p${index}`,
    lane,
    hero: pick(`Hero ${index}`),
    spell: pick("Tốc biến"),
    arcana: { status: "UNKNOWN", entries: [] },
    enchantments: { status: "UNKNOWN", entries: [] },
    equipmentSnapshots: [],
    equipmentEvents: [],
    ...extra,
  })
  const lanes = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
  const side = (code: string, offset: number) => ({
    side: code,
    teamId: code,
    bans: [0, 1, 2, 3].map((index) => pick(`Ban ${offset + index}`)),
    participants: lanes.map((lane, index) => seat(lane, offset + index)),
  })
  const content = {
    seriesId: "s",
    number: 1,
    region: "VN",
    locale: "vi-VN",
    winner: "BLUE",
    durationSeconds: 1122,
    sides: [side("BLUE", 0), side("RED", 5)],
  }
  const entry = (extra: Record<string, unknown> = {}, patch: Record<string, unknown> = {}) =>
    ({
      id: "g",
      version: 3,
      createdAt: "2026-10-29T00:00:00Z",
      updatedAt: "2026-10-29T01:00:00Z",
      missingFields: [],
      content: { ...content, ...patch },
      ...extra,
    }) as Parameters<typeof recordingProgress>[0]

  const ready = recordingProgress(entry())
  assert.equal(ready.state, "ready", "loadouts that the source never showed do not block confirmation")
  assert.equal(ready.done, ready.total)
  assert.equal(ready.steps.find((step) => step.id === "arcana")?.status, "todo")
  assert.equal(ready.steps.find((step) => step.id === "arcana")?.required, false)

  const blue = content.sides[0]!
  const partial = recordingProgress(
    entry(
      { missingFields: ["sides[1].participants[0].spell"] },
      {
        winner: null,
        sides: [
          {
            ...blue,
            participants: blue.participants.map((participant, index) => ({
              ...participant,
              arcana:
                index === 0
                  ? { status: "PARTIAL", entries: [{ selection: {}, count: 10, color: "RED" }], observedAtSeconds: 27 }
                  : { status: "NOT_SHOWN", entries: [] },
            })),
          },
          content.sides[1],
        ],
      },
    ),
  )
  assert.equal(partial.state, "recording")
  assert.equal(partial.steps.find((step) => step.id === "result")?.status, "partial")
  assert.equal(partial.steps.find((step) => step.id === "checks")?.status, "todo")
  assert.equal(
    partial.steps.find((step) => step.id === "arcana")?.detail,
    "1 một phần, 4 không hiển thị, 5 chưa ghi, 1 có mốc",
  )

  assert.equal(recordingProgress(entry({ publishedAt: "2026-10-29T01:00:00Z" })).state, "confirmed")
  assert.equal(
    recordingProgress(entry({ publishedAt: "2026-10-29T00:30:00Z" })).state,
    "changed",
    "edits after confirming wait for a new confirmation",
  )
})

/** A complete game whose given seats have items, and what its items step says. */
const itemsStep = (seats: [Side, Lane, Partial<Participant>][]) => {
  const entry = seats.reduce((game, [side, lane, change]) => seat(game, side, lane, change), completeGame(1, "a"))
  const progress = recordingProgress(entry)
  return { progress, step: progress.steps.find((step) => step.id === "items")! }
}
const list: Partial<Participant> = { build: [{ item: { id: null, name: "Thánh kiếm" }, role: "CORE", sold: true }] }
const moment = (item: string | null): Partial<Participant> => ({
  equipmentSnapshots: [{ atSeconds: 900, slots: [{ slot: 1, known: true, item: item ? { name: item } : null }] }],
})

test("the items step counts the items seen at the end of an older record as built", () => {
  const { step } = itemsStep([
    ["BLUE", "TOP", list],
    ["BLUE", "MID", list],
    ["RED", "TOP", moment("Thánh kiếm")],
  ])
  assert.equal(step.detail, "3/10")
  assert.equal(step.status, "partial")
})

test("a moment of the middle of the game is no record of what its player ended with", () => {
  const early = moment("Thánh kiếm").equipmentSnapshots!.map((snapshot) => ({ ...snapshot, atSeconds: 500 }))
  const { step } = itemsStep([["BLUE", "TOP", { equipmentSnapshots: early }]])
  assert.equal(step.detail, "0/10")
})

test("a moment that shows an empty inventory is no record of items", () => {
  const { step } = itemsStep([["BLUE", "TOP", moment(null)]])
  assert.equal(step.detail, "0/10")
  assert.equal(step.status, "todo")
})

test("items nobody recorded hold no game back and are no part of a complete record", () => {
  const { progress, step } = itemsStep([])
  assert.equal(step.required, false)
  assert.equal(progress.state, "ready")
  assert.equal(progress.publishable, true)
})

/** One step of a game that has everything publishing asks for, and more. */
const stepOf = (id: string, change: Partial<GameContent>) => {
  const complete = completeGame(1, "a")
  const progress = recordingProgress({ ...complete, content: { ...complete.content, ...change } })
  return progress.steps.find((step) => step.id === id)!
}

/** A complete game whose sides keep only their first `count` bans. */
const withBans = (count: number) => {
  const complete = completeGame(1, "a")
  const sides = complete.content.sides.map((side) => ({ ...side, bans: side.bans.slice(0, count) }))
  return { ...complete, content: { ...complete.content, sides } }
}

test("a match played before 2019 is asked only for as many bans as its games hold", () => {
  const games = [withBans(3), withBans(2)]
  assert.equal(bansPerSide(2018, games), 3)
  const bans = (entry: (typeof games)[number]) =>
    recordingProgress(entry, 2018, false, bansPerSide(2018, games)).steps.find((step) => step.id === "bans")!
  assert.equal(bans(games[0]!).status, "done")
  assert.equal(bans(games[1]!).detail, "4/6")
})

test("from 2019 every side is asked for four bans", () => {
  assert.equal(bansPerSide(2019, [withBans(3)]), 4)
  assert.equal(bansPerSide(null, [withBans(3)]), 4)
})

test("a game that was not drafted is asked for no bans and no turns", () => {
  const undrafted = completeGame(1, "a")
  const { steps } = recordingProgress(
    {
      ...undrafted,
      content: {
        ...undrafted.content,
        pickMode: "BLIND",
        sides: undrafted.content.sides.map((side) => ({ ...side, bans: [] })),
      },
    },
    2023,
  )
  assert.equal(steps.find((step) => step.id === "bans")?.status, "done")
  assert.equal(steps.find((step) => step.id === "draft")?.skipped, true)
})

test("a match before 2019 whose games hold no ban is not asked for any", () => {
  const entry = withBans(0)
  const bans = recordingProgress(entry, 2017, false, bansPerSide(2017, [entry])).steps.find(
    (step) => step.id === "bans",
  )!
  assert.equal(bans.status, "done")
  assert.equal(bans.detail, "Trận không ghi lượt cấm")
})

test("a game saved within two seconds of its publication is still the copy that was published", () => {
  const publishedAt = "2026-09-02T00:00:00.000Z"
  const progress = recordingProgress(completeGame(1, "a", { publishedAt, updatedAt: "2026-09-02T00:00:01.500Z" }))
  assert.equal(progress.state, "confirmed")
})

test("eighteen turns are a recorded draft only once the line-ups are locked", () => {
  const turns = DRAFT_ORDER.map((turn, index) => ({
    ...turn,
    order: index + 1,
    hero: { id: null, name: `hero ${index}` },
    atSecond: 600 + index * 10,
  }))
  assert.equal(stepOf("draft", { draft: { startSecond: 600, lockedSecond: null, turns } }).status, "partial")
})

test("0:00 without a video is no place in one", () => {
  assert.equal(stepOf("video", { sourceTimestampSeconds: 1000 }).status, "todo")
})

test("a match lists what it still needs: score, missing games, video and each game's gaps", async () => {
  const { matchRecording } = await import("../src/features/esports/model/match-recording")
  const pick = (name: string) => ({ id: null, name })
  const lanes = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
  const side = (code: string, spells: boolean) => ({
    side: code,
    teamId: code,
    bans: [0, 1, 2, 3].map((index) => pick(`${code} ban ${index}`)),
    participants: lanes.map((lane, index) => ({
      playerId: `${code}${index}`,
      lane,
      hero: pick(`${code} hero ${index}`),
      spell: spells ? pick("Tốc biến") : { id: null, name: null },
      arcana: { status: "UNKNOWN", entries: [] },
      enchantments: { status: "UNKNOWN", entries: [] },
      equipmentSnapshots: [],
      equipmentEvents: [],
    })),
  })
  const game = (number: number, extra: Record<string, unknown> = {}, spells = true) =>
    ({
      id: `g${number}`,
      version: 1,
      createdAt: "2026-10-29T00:00:00Z",
      updatedAt: "2026-10-29T01:00:00Z",
      missingFields: [],
      content: {
        seriesId: "s",
        number,
        region: "VN",
        locale: "vi-VN",
        winner: "BLUE",
        durationSeconds: 900,
        sourceUrl: "https://youtu.be/R5rCsGqDJIg",
        sides: [side("BLUE", spells), side("RED", spells)],
      },
      ...extra,
    }) as Parameters<typeof matchRecording>[1][number]
  const series = (extra: Record<string, unknown> = {}) => ({
    code: "s",
    tournamentId: "t",
    teamAId: "a",
    teamBId: "b",
    bestOf: 5,
    ...extra,
  })

  const later = matchRecording(series({ scheduledAt: "2026-12-01T10:00:00Z" }), [], Date.parse("2026-10-29T00:00:00Z"))
  assert.equal(later.state, "upcoming")
  assert.deepEqual(later.gaps, [])

  const played = matchRecording(series({ result: { scoreA: 3, scoreB: 1 } }), [
    game(1, { publishedAt: "2026-10-29T01:00:00Z" }),
    game(2, {}, false),
  ])
  assert.equal(played.state, "missing")
  assert.equal(played.expected, 4)
  assert.equal(played.confirmed, 1)
  assert.deepEqual(
    played.gaps.map((gap) => gap.text),
    ["Thiếu 2/4 ván", "Ván 2: thiếu phụ trợ"],
  )
  assert.equal(played.gaps[1]!.gameId, "g2", "a game's gap opens that game")

  const publishedWithGap = matchRecording(series({ result: { scoreA: 1, scoreB: 0 }, bestOf: 1 }), [
    game(1, { publishedAt: "2026-10-29T01:00:00Z" }, false),
  ])
  assert.deepEqual(
    publishedWithGap.gaps.map((gap) => gap.text),
    ["Ván 1: thiếu phụ trợ"],
    "a game published with something unknown still asks for it",
  )

  const waiting = matchRecording(series({ result: { scoreA: 1, scoreB: 0 }, bestOf: 1 }), [game(1)])
  assert.equal(waiting.state, "unconfirmed")
  assert.deepEqual(
    waiting.gaps.map((gap) => gap.text),
    ["Ván 1 chờ xuất bản"],
  )

  const done = matchRecording(series({ result: { scoreA: 1, scoreB: 0 }, bestOf: 1 }), [
    game(1, { publishedAt: "2026-10-29T01:00:00Z" }),
  ])
  assert.equal(done.state, "complete")

  const noScore = matchRecording(
    series({ scheduledAt: "2026-10-01T10:00:00Z" }),
    [],
    Date.parse("2026-10-29T00:00:00Z"),
  )
  assert.deepEqual(
    noScore.gaps.map((gap) => gap.text),
    ["Chưa có tỷ số trận", "Chưa gắn video"],
    "a match that should have been played asks for its score and video",
  )
})

test("a game whose broadcast is gone asks for nothing only a video shows and is counted apart", async () => {
  const { publishRows } = await import("../src/features/esports/model/match-publishing")
  const entry = { ...game(1, "a", { durationSeconds: 900 }), missingFields: ["sides[0].participants[0].hero"] }

  const progress = recordingProgress(entry, 2022, true)
  const [row] = publishRows([entry], 2022, true)

  assert.equal(progress.lost, true)
  assert.equal(progress.publishable, false)
  assert.equal(progress.state, "recording")
  assert.equal(progress.steps.find((step) => step.id === "heroes")?.skipped, true)
  assert.equal(row?.state, "lost")
  assert.deepEqual(row?.issues, [])
})

test("a game with a video of its own still asks for its heroes where the tournament's broadcasts are gone", () => {
  const entry = game(1, "a", { durationSeconds: 900, sourceUrl: "https://www.youtube.com/watch?v=LMwyudO4a94" })

  const progress = recordingProgress(entry, 2022, true)

  assert.equal(progress.lost, false)
  assert.equal(progress.steps.find((step) => step.id === "heroes")?.required, true)
})

const VIDEO = "https://www.youtube.com/watch?v=LMwyudO4a94"

test("a match without a video is asked for one from 2023 on, not before", () => {
  const { content } = match()

  assert.deepEqual(
    [2022, 2023, null].map((year) => videoExcused(content, year)),
    [true, false, false],
  )
})

test("a match marked as having no video left is not asked for one until it has a video again", () => {
  const marked = match(undefined, { videoLost: true }).content

  assert.equal(videoExcused(marked, 2026), true)
  assert.equal(videoExcused({ ...marked, sourceUrl: VIDEO }, 2026), false)
})

test("a match of an old tournament with a video is asked for what the video shows", () => {
  assert.equal(videoExcused(match(undefined, { sourceUrl: VIDEO }).content, 2019), false)
})

test("a match marked as having no video left does not ask for it", async () => {
  const { matchRecording } = await import("../src/features/esports/model/match-recording")
  const marked = match([1, 0], { bestOf: 1, videoLost: true }).content

  const { gaps } = matchRecording(marked, [game(1, "a", { durationSeconds: 900 })])

  assert.deepEqual(gaps, [])
})

test("the games of a tournament are excused by their own match", async () => {
  const { publishRows } = await import("../src/features/esports/model/match-publishing")
  const of = (seriesId: string, number: number) => game(number, "a", { seriesId, durationSeconds: 900 })

  const rows = publishRows([of("gone", 1), of("open", 2)], 2026, ({ seriesId }) => seriesId === "gone")

  assert.deepEqual(
    rows.map((row) => row.state),
    ["lost", "blocked"],
  )
})
