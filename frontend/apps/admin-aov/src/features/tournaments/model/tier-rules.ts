import type { DraftRule, TierRule, TierRules, TournamentTier } from "@aov/community-contracts"
import {
  criterionName,
  TIER_FLOORS,
  type EventRole,
  type TierCriterion,
  type TierMethod,
  type TierScore,
} from "@aov/community-contracts/tier-points"
import { formatNumber } from "@/lib/text"

/** Contracts word themselves in both languages of the Stream; Admin is in Vietnamese. */
const vietnamese = (text: string) => text
const percent = (share: number) => `${formatNumber(Math.round(share * 100))}%`

export const DRAFT_RULES: Record<DraftRule, string> = { GLOBAL: "Cấm chọn toàn cục", STANDARD: "Cấm chọn thường" }
export const METHOD_NAMES: Record<TierMethod, string> = {
  SOURCE: "Chép theo Liquipedia",
  ROUTE: "Theo đường tới giải quốc tế",
  POINTS: "Chấm điểm 100",
}
/** The ways that are over: how a tournament got its tier then, and why another way took its place. */
export const PAST_METHODS: Record<
  Exclude<TierMethod, "POINTS">,
  { how: string; tiers?: [Exclude<TournamentTier, "UNKNOWN">, string][]; left: string }
> = {
  SOURCE: {
    how: "Giải mang hạng ghi ở Liquipedia lúc nhập dữ liệu.",
    left: "Trang đó xếp Liên Quân chung với Honor of Kings, và phần phụ của giải mang luôn hạng của giải chính.",
  },
  ROUTE: {
    how: "Xếp tay theo suất dự giải quốc tế của từng mùa. Vòng loại thấp hơn hai bậc so với giải mà nó chọn đội.",
    tiers: [
      ["S", "Giải quốc tế: AIC, APL, AWC, Throne of Glory 2017"],
      ["A", "Giải cao nhất khu vực, có suất vào thẳng giải S"],
      ["B", "Vòng loại vào thẳng giải S, giải hạng hai, giải nữ quốc tế"],
      ["C", "Vòng loại, vòng thăng hạng của giải A"],
      ["D", "Vòng loại của giải B, vòng loại mở, giao hữu, biểu diễn"],
    ],
    left: "Mọi mùa của một hệ thống gần như cùng hạng, không tính tiền thưởng, luật cấm chọn, video và năm đấu.",
  },
}

const ROLE_NAMES: [EventRole, (rules: TierRules) => string][] = [
  ["INTERNATIONAL", () => "Giải quốc tế"],
  ["TOP_LEAGUE", ({ measure }) => `Giải khu vực có từ ${measure.leastAbroad} đội dự giải quốc tế`],
  ["SECOND_LEAGUE", () => "Giải khu vực khác"],
  ["INTERNATIONAL_QUALIFIER", () => "Vòng loại, Wildcard của giải quốc tế"],
  ["INTERNATIONAL_PART", () => "Giải phụ của giải quốc tế, như giải nữ"],
  ["QUALIFIER", () => "Vòng loại, Wildcard khác, vòng thăng hạng"],
  ["PART", () => "Giải phụ khác"],
]

export const usd = (amount: number) => `${formatNumber(amount)} USD`

function how(criterion: TierCriterion, { criteria, measure, usual }: TierRules): string {
  const most = criteria[criterion]
  switch (criterion) {
    case "ROLE":
      return `Giải quốc tế là giải chính có đội từ ${measure.leastRegions} khu vực trở lên, không khu vực nào quá nửa.`
    case "FIELD":
      return (
        `Mỗi đội dự giải quốc tế trong ${measure.monthsAround} tháng trước hoặc sau được ${percent(measure.takingPart)} ` +
        `số điểm, phần còn lại theo tỷ lệ thắng ở đó, thắng từ ${percent(measure.winShare)} là đủ. Lấy trung bình cả giải.`
      )
    case "PRIZE":
      return usual.prizeUsd == null
        ? "So với tiền thưởng giải quốc tế hiện nay."
        : `Từ ${usd(usual.prizeUsd)} là đủ điểm, từ ${usd(usual.prizeUsd * measure.leastPrize)} trở xuống là 0.`
    case "DRAFT":
      return (
        `${formatNumber(most * measure.draftRule)} điểm khi dùng ${DRAFT_RULES[usual.draftRule].toLowerCase()}, ` +
        `${formatNumber(most * (1 - measure.draftRule))} điểm theo số lượt cấm, đủ ${usual.bans} lượt là trọn.`
      )
    case "VIDEO":
      return "Phần số ván đã đấu còn video để xem lại."
    case "YEAR":
      return `Giải năm nay đủ điểm, mỗi năm lùi lại bớt ${formatNumber(most / 10)}.`
  }
}

/** Each criterion of the points with what it can give and how it is read. */
export function criterionRules(rules: TierRules) {
  return (Object.keys(rules.criteria) as TierCriterion[])
    .sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
    .map((criterion) => ({
      criterion,
      name: criterionName(criterion, vietnamese),
      most: rules.criteria[criterion],
      how: how(criterion, rules),
      roles:
        criterion === "ROLE"
          ? ROLE_NAMES.map(([role, name]) => ({ name: name(rules), points: rules.roles[role] }))
          : undefined,
    }))
}
const ORDER: TierCriterion[] = ["ROLE", "FIELD", "PRIZE", "DRAFT", "VIDEO", "YEAR"]

export type RuleChange = { name: string; from: string; to: string }

/** What moved between two rules of the points, in the words the page has for each number. */
export function ruleChanges(before: TierRules, after: TierRules): RuleChange[] {
  const lines: [string, (rules: TierRules) => string][] = [
    ["Tiền thưởng giải quốc tế", ({ usual }) => (usual.prizeUsd == null ? "chưa rõ" : usd(usual.prizeUsd))],
    ["Luật cấm chọn giải quốc tế", ({ usual }) => DRAFT_RULES[usual.draftRule]],
    ["Lượt cấm mỗi đội", ({ usual }) => String(usual.bans)],
    ...TIER_FLOORS.filter(([, floor]) => floor > 0).map(([tier]): [string, (rules: TierRules) => string] => [
      `Hạng ${tier} từ`,
      ({ floors }) => `${floors[tier]} điểm`,
    ]),
    ...ORDER.map((criterion): [string, (rules: TierRules) => string] => [
      `Điểm mục ${criterionName(criterion, vietnamese).toLowerCase()}`,
      ({ criteria }) => String(criteria[criterion]),
    ]),
    ...ROLE_NAMES.map(([role, name]): [string, (rules: TierRules) => string] => [
      name(after),
      ({ roles }) => `${roles[role]} điểm`,
    ]),
    ["Khu vực góp mặt ở giải quốc tế", ({ measure }) => `từ ${measure.leastRegions}`],
    ["Giải quốc tế đem so", ({ measure }) => `${measure.yearsToday} năm gần nhất`],
    [
      "Cách đo các đội",
      ({ measure }) =>
        `${measure.monthsAround} tháng, dự giải ${percent(measure.takingPart)}, thắng từ ${percent(measure.winShare)}`,
    ],
    ["Tiền thưởng thấp nhất có điểm", ({ measure }) => percent(measure.leastPrize)],
    ["Phần của luật trong cấm chọn", ({ measure }) => percent(measure.draftRule)],
  ]
  return lines
    .map(([name, read]) => ({ name, from: read(before), to: read(after) }))
    .filter(({ from, to }) => from !== to)
}

export type PastRule = TierRule & { until?: string | null; changes?: RuleChange[] }

/** The rules, the one in force first: when each gave way to the next, and what moved where both counted points. */
export const ruleHistory = (lines: TierRule[]): PastRule[] =>
  lines.map((line, index) => {
    const before = lines[index + 1]
    return {
      ...line,
      until: lines[index - 1]?.appliedAt,
      changes: line.rules && before?.rules ? ruleChanges(before.rules, line.rules) : undefined,
    }
  })

/** What is missing of a tournament's record and costs it points, with what a full record would give it. */
export type TierGap = { kind: "VIDEO" | "PRIZE" | "DRAFT"; text: string; reach?: string }

export function tierGaps({ tier, parts, facts }: TierScore): TierGap[] {
  if (facts.role === "SHOW" || facts.role === "SOLO" || (facts.cancelled && facts.played === 0)) return []
  const gaps: TierGap[] = []
  const missing = facts.games - facts.gamesWithVideo
  if (missing > 0) {
    const known = parts.filter(({ points }) => points != null)
    const sum = known.reduce((all, { criterion, points, most }) => all + (criterion === "VIDEO" ? most : points!), 0)
    const most = known.reduce((all, part) => all + part.most, 0)
    const share = facts.cancelled ? facts.played / facts.matches : 1
    const points = Math.round((sum * 1000 * share) / most) / 10
    const reached = TIER_FLOORS.find(([, floor]) => points >= floor)![0]
    gaps.push({
      kind: "VIDEO",
      text: `${missing} trên ${facts.games} ván chưa có video`,
      reach: `Có đủ thì được ${formatNumber(points)} điểm${reached === tier ? "" : `, lên hạng ${reached}`}`,
    })
  }
  // Winners of a qualifier are paid in places, so no prize money is no gap there.
  const qualifies = facts.role === "QUALIFIER" || facts.role === "INTERNATIONAL_QUALIFIER"
  if (facts.prizeUsd == null && !qualifies)
    gaps.push({ kind: "PRIZE", text: "Chưa ghi tiền thưởng", reach: "Mục này đang 0 điểm" })
  if (!facts.draftRule)
    gaps.push({ kind: "DRAFT", text: "Chưa ghi luật cấm chọn", reach: "Điểm đang chia cho các mục còn lại" })
  return gaps
}
