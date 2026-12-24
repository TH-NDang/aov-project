import assert from "node:assert/strict"
import test from "node:test"
import { cancelledReading, criterionReading, type TierFacts } from "../src/tier-points.ts"

const vietnamese = (text: string) => text
const english = (_vietnamese: string, text: string) => text

const facts: TierFacts = {
  role: "TOP_LEAGUE",
  teams: 8,
  abroad: 3,
  prizeUsd: 34_772,
  usualPrizeUsd: 500_000,
  draftRule: "GLOBAL",
  bans: 4,
  games: 139,
  gamesWithVideo: 120,
  year: 2017,
  cancelled: false,
  matches: 59,
  played: 59,
}

test("each criterion says what it was read from, in the reader's language and numbers", () => {
  assert.equal(criterionReading("PRIZE", facts, vietnamese, "vi-VN"), "34.772 USD, giải quốc tế nay là 500.000 USD")
  assert.equal(
    criterionReading("PRIZE", facts, english, "en-US"),
    "34,772 USD; international events now pay 500,000 USD",
  )
  assert.equal(criterionReading("FIELD", facts, vietnamese, "vi-VN"), "3 trên 8 đội dự giải quốc tế gần đó")
  assert.equal(criterionReading("VIDEO", facts, vietnamese, "vi-VN"), "120 trên 139 ván còn video")
  assert.equal(criterionReading("YEAR", facts, vietnamese, "vi-VN"), "2017")
})

test("the bans are told only where games recorded them", () => {
  assert.equal(criterionReading("DRAFT", facts, vietnamese, "vi-VN"), "Cấm chọn toàn cục, 4 lượt cấm")
  assert.equal(criterionReading("DRAFT", { ...facts, bans: 1 }, english, "en-US"), "Global ban/pick, 1 ban")
  assert.equal(criterionReading("DRAFT", { ...facts, bans: null }, vietnamese, "vi-VN"), "Cấm chọn toàn cục")
})

test("what is not on record is said so, not left out", () => {
  const bare = { ...facts, prizeUsd: null, draftRule: null, games: 0, gamesWithVideo: 0, year: null }
  assert.equal(criterionReading("PRIZE", bare, vietnamese, "vi-VN"), "Chưa ghi tiền thưởng")
  assert.equal(criterionReading("DRAFT", bare, vietnamese, "vi-VN"), "Chưa ghi luật cấm chọn")
  assert.equal(criterionReading("VIDEO", bare, vietnamese, "vi-VN"), "Chưa có ván nào để xem")
  assert.equal(criterionReading("YEAR", bare, vietnamese, "vi-VN"), "Chưa rõ năm")
})

test("a cancelled event says how far it came", () => {
  assert.equal(cancelledReading(facts, vietnamese), null)
  assert.match(cancelledReading({ ...facts, cancelled: true, played: 10 }, vietnamese)!, /10 trên 59 trận/)
  assert.match(cancelledReading({ ...facts, cancelled: true, played: 0 }, vietnamese)!, /trước khi đấu/)
})
