import assert from "node:assert/strict"
import { test } from "node:test"
import type { TierRule, TierRules } from "@aov/community-contracts"
import type { TierScore } from "@aov/community-contracts/tier-points"
import { criterionRules, ruleChanges, ruleHistory, tierGaps } from "../src/features/tournaments/model/tier-rules"

Object.defineProperty(globalThis, "navigator", { value: { language: "vi-VN" } })

const rules: TierRules = {
  criteria: { ROLE: 30, FIELD: 20, PRIZE: 20, DRAFT: 10, VIDEO: 10, YEAR: 10 },
  roles: {
    INTERNATIONAL: 30,
    TOP_LEAGUE: 16,
    SECOND_LEAGUE: 10,
    INTERNATIONAL_QUALIFIER: 10,
    INTERNATIONAL_PART: 10,
    QUALIFIER: 5,
    PART: 5,
    SHOW: 0,
    SOLO: 0,
  },
  floors: { S: 85, A: 58, B: 38, C: 20, D: 0 },
  measure: {
    yearsToday: 3,
    leastRegions: 3,
    monthsAround: 12,
    takingPart: 0.4,
    winShare: 0.5,
    leastAbroad: 2,
    leastPrize: 0.01,
    draftRule: 0.6,
  },
  usual: { prizeUsd: 500_000, draftRule: "GLOBAL", bans: 4 },
  events: ["aic-2026"],
}

// the rule in force
test("says each criterion with the numbers the server works with", () => {
  const lines = criterionRules(rules)
  assert.deepEqual(
    lines.map(({ name, most }) => `${name} ${most}`),
    ["Vai trò 30", "Các đội 20", "Tiền thưởng 20", "Luật cấm chọn 10", "Video xem lại 10", "Năm đấu 10"],
  )
  assert.equal(lines[0]!.how, "Giải quốc tế là giải chính có đội từ 3 khu vực trở lên, không khu vực nào quá nửa.")
  assert.deepEqual(lines[0]!.roles?.[1], { name: "Giải khu vực có từ 2 đội dự giải quốc tế", points: 16 })
  assert.equal(lines[2]!.how, "Từ 500.000 USD là đủ điểm, từ 5.000 USD trở xuống là 0.")
  assert.equal(lines[3]!.how, "6 điểm khi dùng cấm chọn toàn cục, 4 điểm theo số lượt cấm, đủ 4 lượt là trọn.")
})

// the rules before it
const points: TierRule = { method: "POINTS", appliedAt: "2026-12-24T14:42:21Z", moved: 90, rules }
const later: TierRules = {
  ...rules,
  usual: { prizeUsd: 800_000, draftRule: "GLOBAL", bans: 5 },
  events: ["aic-2027"],
}

test("names only what moved", () => {
  assert.deepEqual(ruleChanges(rules, later), [
    { name: "Tiền thưởng giải quốc tế", from: "500.000 USD", to: "800.000 USD" },
    { name: "Lượt cấm mỗi đội", from: "4", to: "5" },
  ])
  assert.deepEqual(ruleChanges(rules, { ...rules, floors: { ...rules.floors, A: 60 } }), [
    { name: "Hạng A từ", from: "58 điểm", to: "60 điểm" },
  ])
  assert.deepEqual(ruleChanges(rules, { ...rules, events: ["another"] }), [])
})

test("ends each rule where the next one began", () => {
  const history = ruleHistory([
    { method: "POINTS", appliedAt: "2027-07-20T03:10:00Z", moved: 12, rules: later },
    points,
    { method: "ROUTE", appliedAt: "2026-12-24T08:54:00Z", moved: 100 },
    { method: "SOURCE" },
  ])
  assert.deepEqual(
    history.map(({ until }) => until),
    [undefined, "2027-07-20T03:10:00Z", "2026-12-24T14:42:21Z", "2026-12-24T08:54:00Z"],
  )
  assert.deepEqual(
    history.map(({ changes }) => changes?.length),
    [2, undefined, undefined, undefined],
  )
})

// what is missing of a tournament
// As the server scored AOG Spring 2017 on 2026-12-24.
const score: TierScore = {
  tier: "C",
  points: 26.6,
  parts: [
    { criterion: "ROLE", points: 16, most: 30 },
    { criterion: "FIELD", points: 5, most: 20 },
    { criterion: "PRIZE", points: 3.6, most: 20 },
    { criterion: "DRAFT", points: 1, most: 10 },
    { criterion: "VIDEO", points: 0, most: 10 },
    { criterion: "YEAR", points: 1, most: 10 },
  ],
  facts: {
    role: "TOP_LEAGUE",
    teams: 8,
    abroad: 2,
    prizeUsd: 11_536,
    usualPrizeUsd: 500_000,
    draftRule: "STANDARD",
    bans: 1,
    games: 64,
    gamesWithVideo: 0,
    year: 2017,
    cancelled: false,
    matches: 28,
    played: 28,
  },
}

test("says what the videos would bring", () => {
  assert.deepEqual(tierGaps(score), [
    { kind: "VIDEO", text: "64 trên 64 ván chưa có video", reach: "Có đủ thì được 36,6 điểm" },
  ])
  const near = {
    ...score,
    parts: score.parts.map((part) => (part.criterion === "PRIZE" ? { ...part, points: 6 } : part)),
  }
  assert.equal(tierGaps(near)[0]!.reach, "Có đủ thì được 39 điểm, lên hạng B")
})

test("counts a cancelled event by the part that was played", () => {
  const cancelled: TierScore = {
    ...score,
    tier: "D",
    points: 13.3,
    facts: { ...score.facts, cancelled: true, played: 14 },
  }
  assert.equal(tierGaps(cancelled)[0]!.reach, "Có đủ thì được 18,3 điểm")
})

test("asks for nothing a show or an event never played could use", () => {
  assert.deepEqual(tierGaps({ ...score, facts: { ...score.facts, role: "SHOW" } }), [])
  assert.deepEqual(tierGaps({ ...score, facts: { ...score.facts, role: "SOLO" } }), [])
  assert.deepEqual(tierGaps({ ...score, facts: { ...score.facts, cancelled: true, played: 0 } }), [])
})

test("lists the prize and the draft rule nobody wrote down", () => {
  const bare: TierScore = { ...score, facts: { ...score.facts, gamesWithVideo: 64, prizeUsd: null, draftRule: null } }
  assert.deepEqual(
    tierGaps(bare).map(({ kind }) => kind),
    ["PRIZE", "DRAFT"],
  ) // A qualifier pays in places.
  assert.deepEqual(
    tierGaps({ ...bare, facts: { ...bare.facts, role: "QUALIFIER" } }).map(({ kind }) => kind),
    ["DRAFT"],
  )
})
