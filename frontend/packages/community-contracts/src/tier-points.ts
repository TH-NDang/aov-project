import type { DraftRule } from "./competition.ts"
import type { TournamentTier } from "./index.ts"
import type { TitleText } from "./match-titles.ts"

/** What a tournament's points come from (ADR-078). Together the criteria give 100. */
export type TierCriterion = "ROLE" | "FIELD" | "PRIZE" | "DRAFT" | "VIDEO" | "YEAR"
export type EventRole =
  | "INTERNATIONAL"
  | "TOP_LEAGUE"
  | "SECOND_LEAGUE"
  | "INTERNATIONAL_QUALIFIER"
  | "INTERNATIONAL_PART"
  | "QUALIFIER"
  | "PART"
  | "SHOW"
/** `points` of at most `most`; null while nothing is known of it, and then the other criteria weigh more. */
export type TierPart = { criterion: TierCriterion; points?: number | null; most: number }
/** What the points were read from; `abroad` counts the teams at an international event within a year. */
export type TierFacts = {
  role: EventRole
  teams: number
  abroad: number
  prizeUsd?: number | null
  /** The usual prize money of the international events of the last years. */
  usualPrizeUsd?: number | null
  draftRule?: DraftRule | null
  /** Bans of a side in a game. */
  bans?: number | null
  games: number
  gamesWithVideo: number
  year?: number | null
  cancelled: boolean
  /** The matches planned, and those of them with a result. */
  matches: number
  played: number
}
/** Whether tournaments of this kind stand in a tier. A contest of single players does not: tiers go to events of teams. */
export const hasTier = (type: string | null | undefined) => type !== "SOLO"
export type TierScore = { tier: TournamentTier; points: number; parts: TierPart[]; facts: TierFacts }
/** The points of a tournament now; `previousTier` is the tier they gave before `changedAt`, absent while it never moved. */
export type TierAssessment = { score: TierScore; previousTier?: TournamentTier | null; changedAt: string }

/** How tournaments were put in tiers: as the import had them, by their way to the international stage, by points. */
export type TierMethod = "SOURCE" | "ROUTE" | "POINTS"
/**
 * The numbers the points come from. `measure` is how the parts are read, `usual` what the international events of the
 * last `measure.yearsToday` years have, and `events` are those events.
 */
export type TierRules = {
  criteria: Record<TierCriterion, number>
  roles: Record<EventRole, number>
  floors: Record<Exclude<TournamentTier, "UNKNOWN">, number>
  measure: {
    yearsToday: number
    leastRegions: number
    monthsAround: number
    takingPart: number
    winShare: number
    leastAbroad: number
    leastPrize: number
    draftRule: number
  }
  usual: { prizeUsd?: number | null; draftRule: DraftRule; bans: number }
  events: string[]
}
/**
 * A rule tournaments were put in tiers by since `appliedAt`, absent for the one of the import; `moved` tournaments
 * changed their tier with it. Only points have `rules`, absent until the service first counted.
 */
export type TierRule = {
  method: TierMethod
  appliedAt?: string | null
  moved?: number | null
  rules?: TierRules | null
}

/** The least points of each tier, the highest first, as the service counts them (`TierScoring`). */
export const TIER_FLOORS = [
  ["S", 85],
  ["A", 58],
  ["B", 38],
  ["C", 20],
  ["D", 0],
] as const satisfies readonly (readonly [TournamentTier, number])[]

const CRITERIA: Record<TierCriterion, readonly [string, string]> = {
  ROLE: ["Vai trò", "Role"],
  FIELD: ["Các đội", "Teams"],
  PRIZE: ["Tiền thưởng", "Prize money"],
  DRAFT: ["Luật cấm chọn", "Draft rules"],
  VIDEO: ["Video xem lại", "Videos"],
  YEAR: ["Năm đấu", "Year"],
}
const ROLES: Record<EventRole, readonly [string, string]> = {
  INTERNATIONAL: ["Giải quốc tế", "International event"],
  TOP_LEAGUE: ["Giải khu vực có đội ra quốc tế", "Regional league with teams abroad"],
  SECOND_LEAGUE: ["Giải có ít đội ra quốc tế", "Event with few teams abroad"],
  INTERNATIONAL_QUALIFIER: ["Vòng loại giải quốc tế", "Qualifier of an international event"],
  INTERNATIONAL_PART: ["Giải phụ của giải quốc tế", "Side event of an international event"],
  QUALIFIER: ["Vòng loại", "Qualifier"],
  PART: ["Giải phụ", "Side event"],
  SHOW: ["Giao hữu, biểu diễn: luôn hạng D", "Friendly or show match: always D-Tier"],
}
const RULES: Record<DraftRule, readonly [string, string]> = {
  GLOBAL: ["Cấm chọn toàn cục", "Global ban/pick"],
  STANDARD: ["Cấm chọn thường", "Standard ban/pick"],
}

export const criterionName = (criterion: TierCriterion, text: TitleText) => text(...CRITERIA[criterion])

/** What was read for a criterion, in a few words: the reason its points are what they are. */
export function criterionReading(criterion: TierCriterion, facts: TierFacts, text: TitleText, languageTag: string) {
  const usd = (amount: number) => `${amount.toLocaleString(languageTag)} USD`
  switch (criterion) {
    case "ROLE":
      return text(...ROLES[facts.role])
    case "FIELD":
      return text(
        `${facts.abroad} trên ${facts.teams} đội dự giải quốc tế gần đó`,
        `${facts.abroad} of ${facts.teams} at international events around then`,
      )
    case "PRIZE": {
      if (facts.prizeUsd == null) return text("Chưa ghi tiền thưởng", "No prize money on record")
      const prize = usd(facts.prizeUsd)
      if (facts.usualPrizeUsd == null) return prize
      const usual = usd(facts.usualPrizeUsd)
      return text(`${prize}, giải quốc tế nay là ${usual}`, `${prize}; international events now pay ${usual}`)
    }
    case "DRAFT": {
      if (!facts.draftRule) return text("Chưa ghi luật cấm chọn", "No rule on record")
      const rule = text(...RULES[facts.draftRule])
      if (facts.bans == null) return rule
      return text(`${rule}, ${facts.bans} lượt cấm`, `${rule}, ${facts.bans} ${facts.bans === 1 ? "ban" : "bans"}`)
    }
    case "VIDEO":
      return facts.games === 0
        ? text("Chưa có ván nào để xem", "No game to watch")
        : text(
            `${facts.gamesWithVideo} trên ${facts.games} ván còn video`,
            `${facts.gamesWithVideo} of ${facts.games} games on video`,
          )
    case "YEAR":
      return facts.year == null ? text("Chưa rõ năm", "Year unknown") : String(facts.year)
  }
}

/** What a cancelled event lost of its points; null for one that was played. */
export function cancelledReading({ cancelled, matches, played }: TierFacts, text: TitleText) {
  if (!cancelled) return null
  return played === 0
    ? text("Giải bị hủy trước khi đấu nên không có điểm.", "Cancelled before a match was played, so it has no points.")
    : text(
        `Giải bị hủy khi đấu được ${played} trên ${matches} trận, điểm tính theo phần đã đấu.`,
        `Cancelled after ${played} of ${matches} matches: it keeps that share of its points.`,
      )
}
