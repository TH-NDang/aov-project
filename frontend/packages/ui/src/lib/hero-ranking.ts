/** What the hero's ranking reading holds: the in-game board it was read from and the hero's row on it (ADR-029). */
export interface HeroRankingReading {
  snapshot: {
    code: string
    regionCode: string
    modeCode: string
    modeLabel: string
    periodLabel: string | null
    capturedAt: string
    sourceTimeZone: string | null
    heroes: number
  } | null
  entry: {
    heroId: string
    heroCode: string
    tier: string | null
    winRate: number | null
    pickRate: number | null
    banRate: number | null
    /** Per-match figures with their rank among the snapshot's heroes, the largest first. */
    figures: { metric: string; value: number | null; rank: number | null; of: number }[]
    counters: { heroId: string | null; heroCode: string }[]
  } | null
}

export type HeroRankingEntry = NonNullable<HeroRankingReading["entry"]>
export type HeroRankingSnapshot = NonNullable<HeroRankingReading["snapshot"]>

/** The figures the hero page names, in Vietnamese and English; others the board may carry are left out. */
export const RANKING_FIGURES: Record<string, [string, string]> = {
  DAMAGE_DEALT: ["Sát thương mỗi trận", "Damage per match"],
  DAMAGE_TAKEN: ["Sát thương phải chịu", "Damage taken"],
  KILLS: ["Hạ gục", "Kills"],
  ASSISTS: ["Hỗ trợ", "Assists"],
  // The game gives this one per minute (570–740), unlike the per-match figures above it.
  GOLD: ["Vàng mỗi phút", "Gold per minute"],
}

/** The figures of a row that have a value and a name to show. */
export function rankingFigures(entry: HeroRankingEntry) {
  return entry.figures.filter((figure) => figure.value != null && RANKING_FIGURES[figure.metric])
}

/** A rate as the board writes it, such as 51.27%; a dash when the board has none. */
export function rankingPercent(value: number | null, locale: string) {
  return value == null ? "—" : `${value.toLocaleString(locale, { maximumFractionDigits: 2 })}%`
}

/** A figure with no decimals from a thousand up, as damage per match reads. */
export function rankingAmount(value: number | null, locale: string) {
  return value == null ? "—" : value.toLocaleString(locale, { maximumFractionDigits: value >= 1000 ? 0 : 2 })
}

/** The day a board was captured, as the hero page writes it under the figures. */
export const RANKING_CAPTURE_DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

/** The editor's three notes on a hero, with their names in Vietnamese and English. */
export const HERO_NOTES = [
  ["strengths", "Điểm mạnh", "Strengths"],
  ["weaknesses", "Điểm yếu", "Weaknesses"],
  ["counterTips", "Cách khắc chế", "How to play against"],
] as const

/** One point per line, as editors write them; a leading dash is dropped since the list draws its own marks. */
export function heroNotePoints(value: string | null | undefined) {
  return (value ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*[-•]\s*/, "").trim())
    .filter(Boolean)
}
