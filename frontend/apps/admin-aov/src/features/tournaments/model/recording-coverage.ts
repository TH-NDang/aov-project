import type { TournamentContent, TournamentRecording } from "@aov/community-contracts"
import type { BoardPart } from "@/features/esports/model/recording-board"
import { eraOf, recordingYear } from "@/features/esports/model/recording-eras"

/** The parts of a game a tournament's recording is measured by, as the recording board of the tournament names them. */
export const COVERED_PARTS = [
  "picks",
  "players",
  "spells",
  "enchantments",
  "arcana",
  "items",
  "mvp",
  "result",
] as const satisfies readonly BoardPart[]
export type CoveredPart = (typeof COVERED_PARTS)[number]

/** What only a broadcast shows: a tournament whose broadcasts are gone is not measured by it. */
const SEEN_ONLY: ReadonlySet<CoveredPart> = new Set(["picks", "players", "spells", "enchantments", "arcana", "items"])

/** Broadcasts rarely show the arcana, so a tournament without them is not behind. */
const LEFT_OUT: ReadonlySet<CoveredPart> = new Set(["arcana"])

/** What a tournament is measured by: one part, or all its parts together. */
export type CoverageMeasure = "ALL" | CoveredPart
export const coverageMeasureOf = (value: string | null): CoverageMeasure =>
  COVERED_PARTS.find((part) => part === value) ?? "ALL"

/**
 * How far the recording of a tournament's games goes. Shares are whole percentages of the games there should be: the
 * recorded ones and those only the score of a match tells of. A part the tournament's period does not record has none,
 * and neither has a part only a video shows where the tournament's broadcasts are gone.
 */
export type Coverage = {
  games: number
  missing: number
  /** Games on Stream that were edited since, so readers still see the older version. */
  changed: number
  shares: Record<CoveredPart, number | null>
  /** All parts together; null while the tournament has no games. */
  whole: number | null
}

/** A percentage that reads 100 only when nothing is left, and 0 only when nothing is there. */
const percent = (ratio: number) =>
  ratio >= 1 ? 100 : ratio <= 0 ? 0 : Math.min(99, Math.max(1, Math.round(ratio * 100)))

const NOTHING: Omit<TournamentRecording, "tournamentId"> = {
  games: 0,
  missing: 0,
  published: 0,
  changed: 0,
  result: 0,
  picks: 0,
  players: 0,
  mvp: 0,
  spells: 0,
  enchantments: 0,
  arcana: 0,
  items: 0,
}

export function coverageOf(
  content: Pick<TournamentContent, "year" | "startsOn" | "videosLost">,
  counts: Omit<TournamentRecording, "tournamentId"> = NOTHING,
): Coverage {
  const year = recordingYear(content)
  const skipped = new Set(year == null ? [] : eraOf(year).skippedSteps)
  const expected = counts.games + counts.missing
  const measured = COVERED_PARTS.filter((part) => !skipped.has(part) && !(content.videosLost && SEEN_ONLY.has(part)))
  const counted = measured.filter((part) => !LEFT_OUT.has(part))
  const ratio = (part: CoveredPart) => counts[part] / expected
  const shares = Object.fromEntries(
    COVERED_PARTS.map((part) => [part, expected && measured.includes(part) ? percent(ratio(part)) : null]),
  ) as Coverage["shares"]
  return {
    games: counts.games,
    missing: counts.missing,
    changed: counts.changed,
    shares,
    whole: expected ? percent(counted.reduce((sum, part) => sum + ratio(part), 0) / counted.length) : null,
  }
}

export const shareOf = (coverage: Coverage, measure: CoverageMeasure) =>
  measure === "ALL" ? coverage.whole : coverage.shares[measure]
