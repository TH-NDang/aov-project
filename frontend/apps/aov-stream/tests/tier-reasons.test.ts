import assert from "node:assert/strict"
import { test } from "node:test"
import type { TierScore } from "@aov/community-contracts"
import type { TierCriterion, TierFacts } from "@aov/community-contracts/tier-points"
import { tierReasons } from "../src/lib/tier-reasons.ts"

const vietnamese = (text: string) => text
const MOST: Record<TierCriterion, number> = { ROLE: 30, FIELD: 20, PRIZE: 20, DRAFT: 10, VIDEO: 10, YEAR: 10 }

const old: TierFacts = {
  role: "TOP_LEAGUE",
  teams: 8,
  abroad: 2,
  prizeUsd: 11_536,
  usualPrizeUsd: 500_000,
  draftRule: "STANDARD",
  bans: 1,
  games: 64,
  gamesWithVideo: 48,
  year: 2017,
  cancelled: false,
  matches: 28,
  played: 28,
}
const OLD_POINTS = { ROLE: 16, FIELD: 5, PRIZE: 3.6, DRAFT: 1, VIDEO: 7.5, YEAR: 1 }

/** The lines of a score, those that speak for the event and those against it. */
function told(points: Partial<Record<TierCriterion, number | null>>, facts: Partial<TierFacts> = {}) {
  const score: TierScore = {
    tier: "C",
    points: 34.1,
    parts: (Object.keys(MOST) as TierCriterion[]).map((criterion) => ({
      criterion,
      points: points[criterion] ?? null,
      most: MOST[criterion],
    })),
    facts: { ...old, ...facts },
  }
  const { gains, losses } = tierReasons(score, vietnamese, "vi-VN")
  return { gains: gains.map(({ line }) => line), losses: losses.map(({ line }) => line), notes: losses }
}

test("half of its points make a criterion speak for the event, and the weightiest comes first", () => {
  const { gains, losses } = told(OLD_POINTS)

  assert.deepEqual(gains, ["Giải khu vực có đội ra quốc tế", "Xem lại được 48/64 ván"])
  assert.deepEqual(losses, [
    "Thưởng 11.536 USD",
    "Chỉ 2/8 đội dự giải quốc tế cùng thời",
    "Cấm chọn thường, 1 lượt cấm",
    "Đấu đã lâu, năm 2017",
  ])
})

test("a small prize and an old draft rule say what they are held against", () => {
  const notes = told(OLD_POINTS).notes.flatMap(({ note }) => note ?? [])

  assert.deepEqual(notes, ["Giải quốc tế nay thưởng 500.000 USD", "Khác luật giải quốc tế nay dùng"])
})

test("a criterion nothing is known of is on neither side", () => {
  const { gains, losses } = told({ ROLE: 30, YEAR: 10 }, { role: "INTERNATIONAL", year: 2026, draftRule: null })

  assert.deepEqual(gains, ["Giải quốc tế", "Đấu năm 2026"])
  assert.deepEqual(losses, [])
})

test("teams that went abroad and won little are not told as few", () => {
  assert.deepEqual(told({ FIELD: 8.4 }, { abroad: 7 }).losses, ["7/8 đội dự giải quốc tế nhưng ít thắng"])
  assert.deepEqual(told({ FIELD: 0 }, { abroad: 0 }).losses, ["Không đội nào dự giải quốc tế cùng thời"])
  assert.deepEqual(told({ FIELD: 14 }, { abroad: 7 }).gains, ["7/8 đội dự giải quốc tế cùng thời"])
})

test("videos are told by how much of the event can be watched", () => {
  const videos = (games: number, gamesWithVideo: number) => {
    const { gains, losses } = told({ VIDEO: games ? (10 * gamesWithVideo) / games : 0 }, { games, gamesWithVideo })
    return [...gains, ...losses][0]
  }

  assert.equal(videos(64, 64), "Xem lại được mọi ván")
  assert.equal(videos(85, 14), "Chỉ xem lại được 14/85 ván")
  assert.equal(videos(174, 0), "Chưa có video xem lại")
  assert.equal(videos(0, 0), "Chưa có ván nào để xem")
})

test("a prize that is not on record is said so", () => {
  assert.deepEqual(told({ PRIZE: 0 }, { prizeUsd: null }).losses, ["Chưa ghi tiền thưởng"])
})
