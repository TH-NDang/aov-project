import assert from "node:assert/strict"
import { test } from "node:test"
import type { BroadcastEvent, BroadcastFollow } from "@aov/community-contracts"
import {
  followChanges,
  followState,
  lastOutcome,
  sortedPending,
  validTag,
} from "../src/features/competition/model/broadcast-follow"

const RUN = "2026-12-04T10:00:00Z"
const EARLIER = "2026-12-04T09:45:00Z"
const event = (kind: BroadcastEvent["kind"], at = RUN, matchKey: string | null = "sw-r1-m1"): BroadcastEvent => ({
  at,
  kind,
  matchKey,
  matchLabel: "Lượt 1 · 3/12",
  teamA: "bme",
  teamB: "bmg",
  url: kind.startsWith("VIDEO") ? `https://www.youtube.com/watch?v=${kind}` : null,
})
const follow = (patch: Partial<BroadcastFollow>): BroadcastFollow => ({
  tournamentId: "t",
  enabled: true,
  tags: [],
  defaultTags: ["AIC 2026"],
  running: true,
  available: true,
  ...patch,
})

test("the changes of one match in one run read as one line in the order they happen", () => {
  const lines = followChanges([
    event("PUBLISHED", RUN, null),
    event("VIDEO_ADDED"),
    event("OPENED"),
    event("TIMED"),
    event("FILLED"),
  ])

  assert.equal(lines.length, 1)
  assert.deepEqual(lines[0].changes, ["điền đội", "thêm giờ", "mở nhập kết quả", "thêm video"])
  assert.equal(lines[0].url, "https://www.youtube.com/watch?v=VIDEO_ADDED")
})

test("the same match changed by two runs gives two lines, newest first", () => {
  const lines = followChanges([event("VIDEO_UPGRADED"), event("VIDEO_ADDED", EARLIER)])

  assert.deepEqual(
    lines.map((line) => [line.at, line.changes[0]]),
    [
      [RUN, "đổi sang video riêng của trận"],
      [EARLIER, "thêm video"],
    ],
  )
})

test("the newest run tells whether its changes were published or wait in the draft", () => {
  assert.equal(lastOutcome([event("PUBLISHED", RUN, null), event("FILLED"), event("HELD", EARLIER, null)]), "PUBLISHED")
  assert.equal(lastOutcome([event("HELD", RUN, null), event("FILLED")]), "HELD")
  assert.equal(lastOutcome([event("FILLED")]), "DRAFT")
  assert.equal(lastOutcome([]), undefined)
})

test("names no team answers to come first among the open items", () => {
  const sorted = sortedPending([
    { reason: "WAITS_FOR_RESULT", teamA: "a", teamB: "b" },
    { reason: "UNKNOWN_TEAM", name: "XYZ", videoId: "abcdefghijk" },
  ])

  assert.deepEqual(
    sorted.map((row) => row.reason),
    ["UNKNOWN_TEAM", "WAITS_FOR_RESULT"],
  )
})

test("the state says first what stops the reading", () => {
  assert.equal(followState(follow({ available: false })).text, "Máy chủ chưa có khóa YouTube")
  assert.equal(followState(follow({ enabled: false })).text, "Đã tắt")
  assert.equal(followState(follow({ running: false })).text, "Ngoài ngày thi đấu")
  assert.equal(followState(follow({})).tone, "ok")
})

test("a tag needs three letters or digits", () => {
  assert.equal(validTag("AIC 2026"), true)
  assert.equal(validTag("Đấu"), true)
  assert.equal(validTag("x !"), false)
})
