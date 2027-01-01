import { rankedTier } from "@aov/ui/lib/hero-tier"
import {
  capturedAfter,
  daysAfterPatch,
  measuresOf,
  mixesVersions,
  rankingRows,
  type RankingMeasure,
  type RankingPatch,
  type RankingRow,
  type RankingSeries,
} from "./ranking-series.ts"

/**
 * One board out of several markets' boards (ADR-068). The game does not tell how many matches a market plays, so every
 * market counts as if it played the same number. Only captures of one version are put together: a hero a patch has
 * changed in one market and not yet in another is not the same hero. Right after a patch a board still counts days of
 * the version before, so it stands for neither and waits until its whole week is of one version.
 */

/** A market's captures and the patches it got, both oldest first. */
export interface MarketCaptures<P = unknown> {
  regionCode: string
  series: RankingSeries
  patches: readonly RankingPatch<P>[]
}

/** The one capture of a market that goes into the blend, with its rows by hero. */
export interface BlendedMarket {
  regionCode: string
  capture: RankingSeries["snapshots"][number]
  rows: ReadonlyMap<string, RankingRow>
}

export interface RankingBlend<P = unknown> {
  /** The version all the captures show; nothing when no patch before them is known. */
  patch: RankingPatch<P> | undefined
  markets: BlendedMarket[]
  /** The markets that have captures, but none of this version alone. */
  behind: string[]
  rows: RankingRow[]
}

/** The last capture a market has of each version alone, by the version's code. */
function versionsOf<P>({ series, patches }: MarketCaptures<P>) {
  const versions = new Map<string, { patch: RankingPatch<P> | undefined; at: number }>()
  series.snapshots.forEach((snapshot, at) => {
    const patch = patches.filter((entry) => capturedAfter(snapshot.capturedAt, entry)).at(-1)
    if (patch && mixesVersions(daysAfterPatch(patch, snapshot))) return
    versions.set(patch?.code ?? "", { patch, at })
  })
  return versions
}

/** The markets' boards of the newest version that two of them have captured; nothing when no version is shared. */
export function blendMarkets<P>(captures: readonly MarketCaptures<P>[]): RankingBlend<P> | undefined {
  const versions = captures.map(versionsOf)
  const shared = [...new Set(versions.flatMap((entry) => [...entry.keys()]))]
    .map((code) => {
      const held = versions.flatMap((entry) => entry.get(code) ?? [])
      return { code, count: held.length, day: held.map((entry) => entry.patch?.day ?? "").sort()[0] ?? "" }
    })
    .filter((version) => version.count > 1)
    .sort((a, b) => b.day.localeCompare(a.day))[0]
  if (!shared) return undefined

  const markets = captures.flatMap(({ regionCode, series }, index) => {
    const version = versions[index]!.get(shared.code)
    if (!version) return []
    const rows = new Map(rankingRows(series, { after: version.at }).map((row) => [row.heroId, row]))
    return [{ regionCode, capture: series.snapshots[version.at]!, rows }]
  })
  return {
    patch: versions.flatMap((entry) => entry.get(shared.code)?.patch ?? [])[0],
    markets,
    behind: captures.filter((_, index) => !versions[index]!.has(shared.code)).map((entry) => entry.regionCode),
    rows: blendRows(markets),
  }
}

/**
 * A value over the markets that have it. A share of all matches is their plain average. What happens in a hero's own
 * matches (its win rate, its damage) counts more where the hero is picked more, as it would in one pile of matches.
 */
function blended(measure: RankingMeasure, rows: readonly RankingRow[]) {
  const known = rows.filter((row) => row.now[measure] !== null)
  if (!known.length) return null
  const ofAllMatches = measure === "pickRate" || measure === "banRate"
  const weights = known.map((row) => (ofAllMatches ? 1 : (row.now.pickRate ?? 0)))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const sum = known.reduce((sum, row, at) => sum + row.now[measure]! * (total ? weights[at]! : 1), 0)
  return sum / (total || known.length)
}

function blendRows(markets: readonly BlendedMarket[]): RankingRow[] {
  const ids = new Set(markets.flatMap((market) => [...market.rows.keys()]))
  return [...ids].map((heroId) => {
    const own = new Map(
      markets.flatMap((market) => {
        const row = market.rows.get(heroId)
        return row ? [[market.regionCode, row] as const] : []
      }),
    )
    const rows = [...own.values()]
    const now = measuresOf((key) => blended(key, rows))
    return {
      heroId,
      heroCode: rows[0]!.heroCode,
      role: rows[0]!.role,
      tier: rankedTier(now),
      tierMove: null,
      winMoved: false,
      now,
      before: measuresOf(() => null),
      change: measuresOf(() => null),
      markets: own,
    }
  })
}

/** The lowest and the highest of a value over a blended row's markets; nothing when fewer than two have it. */
export function marketSpread(row: RankingRow, measure: RankingMeasure) {
  const known = [...(row.markets?.values() ?? [])].flatMap((entry) => entry.now[measure] ?? [])
  return known.length > 1 ? { low: Math.min(...known), high: Math.max(...known) } : null
}

/** The tiers a hero has over the markets, as long as every one of them lists it. */
function tiersOf(row: RankingRow, markets: number) {
  const tiers = [...(row.markets?.values() ?? [])].flatMap((entry) => entry.tier ?? [])
  return tiers.length === markets ? tiers : null
}

/** Heroes that are T0 or T1 wherever the game is played, strongest first. */
export function strongEverywhere(rows: readonly RankingRow[], markets: number, count: number) {
  return rows
    .filter((row) => tiersOf(row, markets)?.every((reading) => reading.tier <= 1))
    .sort((a, b) => b.tier!.score - a.tier!.score)
    .slice(0, count)
}

/** Heroes that are T0 or T1 in one market and at least two tiers lower in another, the widest gap first. */
export function tierGaps(rows: readonly RankingRow[], markets: number, count: number) {
  return rows
    .flatMap((row) => {
      const tiers = tiersOf(row, markets)
      if (!tiers) return []
      const steps = tiers.map((reading) => reading.tier)
      const scores = tiers.map((reading) => reading.score)
      const best = Math.min(...steps)
      if (best > 1 || Math.max(...steps) - best < 2) return []
      return [{ row, gap: Math.max(...scores) - Math.min(...scores) }]
    })
    .sort((a, b) => b.gap - a.gap)
    .slice(0, count)
    .map((entry) => entry.row)
}
