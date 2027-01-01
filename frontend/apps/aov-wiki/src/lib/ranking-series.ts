import { rankedTier, rankedTierMove, winRateMoved, type TierMove, type TierReading } from "@aov/ui/lib/hero-tier"
import { calendarDaysBetween, dayKeyInZone, isCalendarDate } from "@aov/ui/lib/time-zone"
import { boardMatches, type HeroRankingSnapshot } from "@aov/ui/lib/hero-ranking"

/**
 * The game's ranked boards over time (ADR-068): every confirmed capture of a market with each hero's values across
 * them, and what a patch did to those values. The service only hands out the captures; which two are compared, and
 * which patches lie between them, is worked out here.
 */

/** Shares of all matches, in percent. */
export const RANKING_RATES = ["winRate", "pickRate", "banRate"] as const
/** What a hero does in a match, on average; gold is per minute. */
export const RANKING_FIGURE_KEYS = ["damageDealt", "kills", "gold", "damageTaken", "assists"] as const

export type RankingRate = (typeof RANKING_RATES)[number]
export type RankingFigureKey = (typeof RANKING_FIGURE_KEYS)[number]
export type RankingMeasure = RankingRate | RankingFigureKey

/** Each measure's name, then a short one for a column. */
export const MEASURE_NAMES: Record<RankingMeasure, { name: [string, string]; short: [string, string] }> = {
  winRate: { name: ["Tỷ lệ thắng", "Win rate"], short: ["Thắng", "Win"] },
  pickRate: { name: ["Tỷ lệ chọn", "Pick rate"], short: ["Chọn", "Pick"] },
  banRate: { name: ["Tỷ lệ cấm", "Ban rate"], short: ["Cấm", "Ban"] },
  damageDealt: { name: ["Sát thương mỗi trận", "Damage per match"], short: ["Sát thương", "Damage"] },
  kills: { name: ["Hạ gục mỗi trận", "Kills per match"], short: ["Hạ gục", "Kills"] },
  gold: { name: ["Vàng mỗi phút", "Gold per minute"], short: ["Vàng/phút", "Gold/min"] },
  damageTaken: { name: ["Sát thương phải chịu mỗi trận", "Damage taken per match"], short: ["Chịu đòn", "Taken"] },
  assists: { name: ["Hỗ trợ mỗi trận", "Assists per match"], short: ["Hỗ trợ", "Assists"] },
}

/**
 * A figure as the ranked pages write it, always with the same digits so a column lines up. Lists keep one digit, which
 * is as much as a reader compares; `exact` gives a rate, kills and assists as the board does, with two, so that a small
 * move beside them still shows in the numbers.
 */
export function measureText(measure: RankingMeasure, value: number | null, locale: string, exact = false) {
  if (value === null) return "—"
  const digits = isRate(measure) || measure === "kills" || measure === "assists" ? (exact ? 2 : 1) : 0
  const text = value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return isRate(measure) ? `${text}%` : text
}

export const isRate = (measure: RankingMeasure): measure is RankingRate =>
  (RANKING_RATES as readonly string[]).includes(measure)

type Values = (number | null)[]

/** One hero across the captures: every list has one place per capture, null where the board had no sure value. */
export interface RankingSeriesHero extends Record<RankingMeasure, Values> {
  heroId: string
  heroCode: string
  role: string | null
}

export interface RankingMarket {
  regionCode: string
  snapshots: number
  latestAt: string
}

export interface RankingSeries {
  /** Every market with confirmed captures, whichever one was asked for. */
  markets: RankingMarket[]
  /** Oldest first. */
  snapshots: HeroRankingSnapshot[]
  heroes: RankingSeriesHero[]
}

/** One hero in every market that lists it. */
export interface HeroRankingMarkets {
  markets: { regionCode: string; snapshots: HeroRankingSnapshot[]; hero: RankingSeriesHero }[]
}

/** A patch as one market got it: `day` is on that market's calendar. */
export interface RankingPatch<P = unknown> {
  code: string
  day: string
  timeZone: string
  patch: P
}

interface MarketPatch {
  code: string
  effectiveAt?: string | null
  markets?: { region: string; timeZone: string; effectiveAt?: string | null; effectiveOn?: string | null }[]
}

/** The patches a market got, oldest first; one the market never got, or whose day is not known, is left out. */
export function marketPatches<P extends MarketPatch>(patches: readonly P[], region: string): RankingPatch<P>[] {
  const dated = patches.flatMap((patch) => {
    const market = patch.markets?.find((row) => row.region === region)
    const value = market?.effectiveOn || market?.effectiveAt
    if (!market || !value) return []
    const day = isCalendarDate(value) ? value : dayKeyInZone(value, market.timeZone)
    return [{ code: patch.code, day, timeZone: market.timeZone, patch }]
  })
  return dated.sort((a, b) => a.day.localeCompare(b.day))
}

/**
 * Whether a capture shows matches played on a patch. The board sums up matches already played, so one read on the
 * patch's own day still tells about the version before it.
 */
export const capturedAfter = (capturedAt: string, patch: RankingPatch) =>
  dayKeyInZone(capturedAt, patch.timeZone) > patch.day

/** Two captures set against each other, as places in the series, and the patches that came out between them. */
export interface RankingComparison<P = unknown> {
  key: string
  before: number
  after: number
  /** Oldest first; none when no patch came out in between. */
  patches: RankingPatch<P>[]
}

/** The comparison of the last two captures, whatever happened between them. */
export const LAST_TWO = "last"

/**
 * What a reader can compare, newest first. A patch is measured from the last capture before it to the last one before
 * the patch after it, or to the newest: its whole time in the game. Patches with no capture between them cannot be
 * told apart, so they make one comparison. The last two captures close the list unless a patch already compares them.
 */
export function rankingComparisons<P>(
  snapshots: readonly Pick<HeroRankingSnapshot, "capturedAt">[],
  patches: readonly RankingPatch<P>[],
): RankingComparison<P>[] {
  const last = snapshots.length - 1
  if (last < 1) return []
  // The patches by the first capture that shows them.
  const shown = new Map<number, RankingPatch<P>[]>()
  for (const patch of patches) {
    const at = snapshots.findIndex((snapshot) => capturedAfter(snapshot.capturedAt, patch))
    if (at > 0) shown.set(at, [...(shown.get(at) ?? []), patch])
  }
  const starts = [...shown.keys()].sort((a, b) => a - b)
  const list = starts.map((at, index) => ({
    key: shown.get(at)!.at(-1)!.code,
    before: at - 1,
    after: (starts[index + 1] ?? last + 1) - 1,
    patches: shown.get(at)!,
  }))
  list.reverse()
  if (!list.some((entry) => entry.before === last - 1 && entry.after === last))
    list.push({ key: LAST_TWO, before: last - 1, after: last, patches: shown.get(last) ?? [] })
  return list
}

/** How many days after a patch a capture was made, on the market's calendar. */
export const daysAfterPatch = (patch: RankingPatch, { capturedAt }: Pick<HeroRankingSnapshot, "capturedAt">) =>
  calendarDaysBetween(patch.day, capturedAt, patch.timeZone)

/** How many days after the newest of its patches a comparison's later capture was made. */
export function daysOnPatch(
  comparison: RankingComparison,
  snapshots: readonly Pick<HeroRankingSnapshot, "capturedAt">[],
) {
  const patch = comparison.patches.at(-1)
  return patch && daysAfterPatch(patch, snapshots[comparison.after]!)
}

/** The board sums up the matches of the seven days before the day it was made, as the game's own "?" says. */
export const BOARD_DAYS = 7

/** Whether a board this many days after a patch still counts matches played before it. */
export const mixesVersions = (days: number) => days < BOARD_DAYS

export interface RankingRow {
  heroId: string
  heroCode: string
  role: string | null
  /** Worked out from the three rates of the later capture, the same way in every market (ADR-069). */
  tier: TierReading | null
  tierMove: TierMove | null
  /** Whether enough matches stand behind its win rate for the change of it to say something. */
  winMoved: boolean
  now: Record<RankingMeasure, number | null>
  before: Record<RankingMeasure, number | null>
  /** Rates in percentage points, figures in percent of what they were; null when either capture lacks the value. */
  change: Record<RankingMeasure, number | null>
  /** On a row that blends several markets (ranking-blend.ts), the hero's own row in each. */
  markets?: ReadonlyMap<string, RankingRow>
}

const round = (value: number, digits: number) => Number(value.toFixed(digits))

export function measureChange(measure: RankingMeasure, before: number | null, now: number | null) {
  if (before == null || now == null) return null
  if (isRate(measure)) return round(now - before, 2)
  return before ? round(((now - before) / before) * 100, 1) : null
}

/** Something for every measure. */
export const measuresOf = <T>(read: (measure: RankingMeasure) => T) =>
  Object.fromEntries([...RANKING_RATES, ...RANKING_FIGURE_KEYS].map((key) => [key, read(key)])) as Record<
    RankingMeasure,
    T
  >

/** Every hero on the later capture's board with what changed since the earlier one, if any. */
export function rankingRows(series: RankingSeries, comparison?: { before?: number; after: number }): RankingRow[] {
  const after = comparison?.after ?? series.snapshots.length - 1
  const matches = boardMatches(series.snapshots[after]?.regionCode)
  const at = (values: Values, place: number | undefined) => (place === undefined ? null : (values[place] ?? null))
  return series.heroes
    .map((hero) => {
      const now = measuresOf((key) => at(hero[key], after))
      const before = measuresOf((key) => at(hero[key], comparison?.before))
      return {
        heroId: hero.heroId,
        heroCode: hero.heroCode,
        role: hero.role,
        tier: rankedTier(now, matches),
        tierMove: rankedTierMove(before, now, matches),
        winMoved: Math.min(now.pickRate ?? 0, before.pickRate ?? 0) >= FEW_PICKS && winRateMoved(before, now, matches),
        now,
        before,
        change: measuresOf((key) => measureChange(key, before[key], now[key])),
      }
    })
    .filter((row) => RANKING_RATES.some((key) => row.now[key] !== null))
}

/** A rate that moved less than this reads as unchanged; a figure needs a tenth of a percent more. */
const STILL = { rate: 0.1, figure: 0.5 }

/** Which way a value went, or nothing when it hardly moved. */
export function changeWay(measure: RankingMeasure, change: number | null): "up" | "down" | undefined {
  if (change == null || Math.abs(change) < (isRate(measure) ? STILL.rate : STILL.figure)) return undefined
  return change > 0 ? "up" : "down"
}

/** A hero picked less than this wins or loses by a few matches, so its win rate says nothing about the patch. */
export const FEW_PICKS = 1

/** The heroes whose rate rose and fell the most, largest first. */
export function rankingMovers(rows: readonly RankingRow[], measure: RankingRate, count: number) {
  const sure = (row: RankingRow) => measure !== "winRate" || row.winMoved
  const moved = (way: "up" | "down") =>
    rows
      .filter((row) => changeWay(measure, row.change[measure]) === way && sure(row))
      .sort((a, b) => Math.abs(b.change[measure]!) - Math.abs(a.change[measure]!))
      .slice(0, count)
  return { up: moved("up"), down: moved("down") }
}

export type RankingSort = RankingMeasure | "tier"

/** The rows by a column, a tier by the score behind it. Values not known go last either way. */
export function sortRankingRows(rows: readonly RankingRow[], sort: RankingSort, ascending = false, byChange = false) {
  const value = (row: RankingRow) =>
    sort === "tier" ? (row.tier?.score ?? null) : byChange ? row.change[sort] : row.now[sort]
  return [...rows].sort((a, b) => {
    const left = value(a)
    const right = value(b)
    if (left === null || right === null) return Number(left === null) - Number(right === null)
    return (ascending ? left - right : right - left) || a.heroCode.localeCompare(b.heroCode)
  })
}

interface PatchedRow {
  heroId?: string
  holderId?: string
}

/**
 * The heroes a comparison's patches changed, each with the kinds of change in the order they came. A change to a hero
 * that holds forms reaches every form on the board (ADR-024): `forms` gives the forms by their hero.
 */
export function patchedKinds<R extends PatchedRow>(
  patches: readonly { rows: readonly R[] }[],
  kindOf: (row: R) => string | undefined,
  forms: ReadonlyMap<string, readonly string[]>,
) {
  const kinds = new Map<string, string[]>()
  for (const row of patches.flatMap((patch) => patch.rows)) {
    const kind = kindOf(row)
    if (!row.heroId || !kind) continue
    for (const id of [row.heroId, ...(forms.get(row.heroId) ?? [])]) {
      const held = kinds.get(id) ?? []
      if (!held.includes(kind)) kinds.set(id, [...held, kind])
    }
  }
  return kinds
}
