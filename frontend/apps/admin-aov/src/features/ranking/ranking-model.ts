import { boardMatches } from "@aov/ui/lib/hero-ranking"
import { rankedTier, rankedTierMove, type RankedFigures } from "@aov/ui/lib/hero-tier"
import { formatNumber, normalize, readerLocale } from "@/lib/text"
import type {
  RankingDetail,
  RankingHero,
  RankingMetric,
  RankingRole,
  RankingSummary,
  RankingValue,
} from "./ranking-api"

export interface MetricInfo {
  label: string
  /** The name over its column, as the Wiki heads it. */
  short: string
  percent?: boolean
  /** How many decimals the table shows; a box being typed in shows both the board gives. */
  digits: 0 | 2
  /** A larger number is better for the hero, so a change has a good and a bad side. */
  higherIsBetter?: boolean
}

export const METRICS: Record<RankingMetric, MetricInfo> = {
  WIN_RATE: { label: "Tỷ lệ thắng", short: "Thắng", percent: true, digits: 2, higherIsBetter: true },
  PICK_RATE: { label: "Tỷ lệ chọn", short: "Chọn", percent: true, digits: 2 },
  BAN_RATE: { label: "Tỷ lệ cấm", short: "Cấm", percent: true, digits: 2 },
  DAMAGE_DEALT: { label: "Sát thương mỗi trận", short: "Sát thương", digits: 0 },
  KILLS: { label: "Hạ gục mỗi trận", short: "Hạ gục", digits: 2 },
  GOLD: { label: "Vàng mỗi phút", short: "Vàng/phút", digits: 0 },
  DAMAGE_TAKEN: { label: "Sát thương phải chịu", short: "Chịu đòn", digits: 0 },
  ASSISTS: { label: "Hỗ trợ mỗi trận", short: "Hỗ trợ", digits: 2 },
}
export const METRIC_ORDER = Object.keys(METRICS) as RankingMetric[]
export const RATES: readonly RankingMetric[] = ["WIN_RATE", "PICK_RATE", "BAN_RATE"]

export const ROLE_LABELS: Record<RankingRole, string> = {
  TANK: "Đỡ đòn",
  WARRIOR: "Đấu sĩ",
  ASSASSIN: "Sát thủ",
  MAGE: "Pháp sư",
  MARKSMAN: "Xạ thủ",
  SUPPORT: "Trợ thủ",
}

const withUnit = (metric: RankingMetric, number: number, digits: number, locale: string | undefined) =>
  `${formatNumber(number, { minimumFractionDigits: digits, maximumFractionDigits: digits }, locale)}${METRICS[metric].percent ? "%" : ""}`

/** A number in the reader's locale, such as 49,42% in Vietnamese; a dash where there is none. */
export const formatValue = (
  metric: RankingMetric,
  number: number | null | undefined,
  { digits = METRICS[metric].digits, locale = readerLocale() }: { digits?: number; locale?: string } = {},
) => (number == null ? "—" : withUnit(metric, number, digits, locale))

/** A change with its sign: a rate in points, any other figure in its own unit. */
export function formatChange(metric: RankingMetric, delta: number, locale = readerLocale()) {
  const { digits } = METRICS[metric]
  const number = formatNumber(Math.abs(delta), { minimumFractionDigits: digits, maximumFractionDigits: digits }, locale)
  return /[1-9]/.test(number) ? `${delta > 0 ? "+" : "−"}${number}` : number
}

/** The text a number is typed over: both decimals of the board, without a separator between thousands. */
export const editText = (number: number | null, locale = readerLocale()) =>
  number == null
    ? ""
    : formatNumber(number, { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 }, locale)

/** Reads `130.189,10`, `49,42%` or `49.42` back into a number; null when the text is not a number. */
export function parseNumber(text: string): number | null {
  const cleaned = text.replace(/[%\s]/g, "")
  if (!cleaned) return null
  const normalized = cleaned.includes(",") ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  return Number(normalized)
}

type Values = Partial<Record<RankingMetric, RankingValue>>

export interface RankingRow {
  hero: RankingHero
  values: Values
  /** The same hero in the snapshot being compared with; absent when there is none or the hero is new since. */
  previous?: Values
  /** The matches behind the board (`boardMatches`). */
  matches: number
}

const byMetric = (hero: RankingHero) => Object.fromEntries(hero.values.map((value) => [value.metric, value])) as Values

export function rankingRows(detail: RankingDetail, compare?: RankingDetail | null): RankingRow[] {
  const before = new Map(compare?.heroes.map((hero) => [hero.heroId, byMetric(hero)]) ?? [])
  const matches = boardMatches(detail.regionCode)
  return detail.heroes.map((hero) => ({ hero, values: byMetric(hero), previous: before.get(hero.heroId), matches }))
}

/** Heroes the compared snapshot had but this one does not. */
export function droppedHeroes(detail: RankingDetail, compare: RankingDetail): RankingHero[] {
  const present = new Set(detail.heroes.map((hero) => hero.heroId))
  return compare.heroes.filter((hero) => !present.has(hero.heroId))
}

/** How a number moved since the compared snapshot, or null when either side has no number. */
export function change(row: RankingRow, metric: RankingMetric): number | null {
  const now = row.values[metric]?.number
  const then = row.previous?.[metric]?.number
  return now == null || then == null ? null : Math.round((now - then) * 100) / 100
}

const ratesOf = (values: Values | undefined): RankedFigures => ({
  winRate: values?.WIN_RATE?.number ?? null,
  pickRate: values?.PICK_RATE?.number ?? null,
  banRate: values?.BAN_RATE?.number ?? null,
})

/** The tier the hero's rates give, as the Wiki shows it (ADR-069). */
export const tierOf = (row: RankingRow) => rankedTier(ratesOf(row.values), row.matches)

export const tierMove = (row: RankingRow) => rankedTierMove(ratesOf(row.previous), ratesOf(row.values), row.matches)

export type SortKey = "TIER" | RankingMetric

export interface RankingView {
  role: string
  /** Only heroes with a number still to be settled. */
  openOnly: boolean
  query: string
  sort: SortKey
  ascending: boolean
  /** By how much a column moved instead of by its value. */
  byChange: boolean
}

export const needsReview = (row: RankingRow) => row.hero.values.some((value) => value.needsReview)

const fold = (text: string) => normalize(text.replace(/[’‘`]/g, "'"))

function sortValue(row: RankingRow, { sort, byChange }: RankingView): number | null {
  if (sort !== "TIER") return byChange ? change(row, sort) : (row.values[sort]?.number ?? null)
  const score = tierOf(row)?.score ?? null
  if (!byChange) return score
  const before = rankedTier(ratesOf(row.previous), row.matches)?.score ?? null
  return score === null || before === null ? null : score - before
}

export function viewRows(rows: readonly RankingRow[], view: RankingView): RankingRow[] {
  const query = fold(view.query)
  return (
    rows
      .filter(
        (row) =>
          (!view.role || row.hero.roleOnScreen === view.role) &&
          (!view.openOnly || needsReview(row)) &&
          (!query || fold(row.hero.nameOnScreen).includes(query) || row.hero.heroCode.includes(query)),
      )
      .map((row) => ({ row, by: sortValue(row, view) }))
      // Rows without a value stay at the bottom whichever way the column is sorted.
      .sort((a, b) => {
        if (a.by == null || b.by == null) return a.by == null ? (b.by == null ? 0 : 1) : -1
        return view.ascending ? a.by - b.by : b.by - a.by
      })
      .map(({ row }) => row)
  )
}

/** The numbers of a snapshot that nobody has settled: how many are missing or unsure, and whose they are. */
export function openNumbers(detail: RankingDetail) {
  const heroes = detail.heroes.filter((hero) => hero.values.some((value) => value.needsReview))
  const open = heroes.flatMap((hero) => hero.values.filter((value) => value.needsReview))
  return { heroes, count: open.length, missing: open.filter((value) => value.number == null).length }
}

/** Two names in full; of more, the first two and how many others. */
export function namesOf(heroes: readonly RankingHero[]) {
  const names = heroes.map((hero) => hero.nameOnScreen)
  if (names.length < 3) return names.join(" và ")
  if (names.length === 3) return `${names[0]}, ${names[1]} và ${names[2]}`
  return `${names[0]}, ${names[1]} và ${names.length - 2} tướng khác`
}

/** Snapshots of the same board, the only ones a snapshot can be held against. */
export const sameBoard = (list: readonly RankingSummary[], of: RankingSummary) =>
  list.filter((entry) => entry.id !== of.id && entry.regionCode === of.regionCode && entry.modeCode === of.modeCode)

/** The one a snapshot is compared with unless another is asked for: the last before it, or else the first after. */
export function compareWith(others: readonly RankingSummary[], of: RankingSummary, asked: string | null) {
  const byDay = [...others].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))
  return (
    byDay.find((entry) => entry.id === asked) ??
    byDay.find((entry) => entry.capturedAt < of.capturedAt) ??
    byDay.at(-1) ??
    null
  )
}
