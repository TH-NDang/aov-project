import type { RankingDetail, RankingHero, RankingMetric, RankingValue } from "../../src/features/ranking/ranking-api"

export const value = (
  metric: RankingMetric,
  number: number | null,
  extra: Partial<RankingValue> = {},
): RankingValue => ({
  metric,
  number,
  readText: null,
  needsReview: number == null,
  note: null,
  source: null,
  reviewedAt: null,
  version: 1,
  ...extra,
})

/** A hero with its rates, and with other numbers where a test needs them. */
export const hero = (
  heroId: string,
  name: string,
  [win, pick, ban]: [number | null, number | null, number | null],
  more: RankingValue[] = [],
  roleOnScreen: RankingHero["roleOnScreen"] = "TANK",
): RankingHero => ({
  heroId,
  heroCode: heroId,
  nameOnScreen: name,
  roleOnScreen,
  ratesPosition: 1,
  figuresPosition: null,
  values: [value("WIN_RATE", win), value("PICK_RATE", pick), value("BAN_RATE", ban), ...more],
})

export const snapshot = (id: string, heroes: RankingHero[], extra: Partial<RankingDetail> = {}): RankingDetail => ({
  id,
  code: id,
  regionCode: "VN",
  modeCode: "RANKED_ELITE",
  modeLabel: "Đấu hạng (Tinh Anh trở lên)",
  periodLabel: null,
  capturedAt: "2026-12-20T05:00:00Z",
  sourceTimeZone: "Asia/Ho_Chi_Minh",
  confirmedAt: null,
  heroCount: heroes.length,
  valueCount: 0,
  needsReviewCount: 0,
  version: 1,
  sourceRun: "run",
  sourceNote: null,
  createdAt: "2026-12-20T06:00:00Z",
  images: [],
  heroes,
  ...extra,
})
