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

/** Broadcasts rarely show the arcana, so a tournament without them is not behind. */
const LEFT_OUT: ReadonlySet<CoveredPart> = new Set(["arcana"])

/** What a tournament is measured by: one part, or all its parts together. */
export type CoverageMeasure = "ALL" | CoveredPart
export const coverageMeasureOf = (value: string | null): CoverageMeasure =>
  COVERED_PARTS.find((part) => part === value) ?? "ALL"

/**
 * How far the recording of a tournament's games goes. A share is the whole percentage of a part the games hold of what
 * they are due: every seat counts, so nine players of ten count 90% of a game, and the games only the score of a match
 * tells of count as holding nothing. The server says what each part is due (`due`): where the tournament's broadcasts
 * are gone, a game without a video of its own is not asked for what only a video shows. A part the tournament's period
 * does not record has no share, and neither has a part nothing is due of.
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

const NONE = { result: 0, picks: 0, players: 0, mvp: 0, spells: 0, enchantments: 0, arcana: 0, items: 0 }
const NOTHING: Omit<TournamentRecording, "tournamentId"> = {
  games: 0,
  missing: 0,
  published: 0,
  changed: 0,
  ...NONE,
  due: NONE,
}

export function coverageOf(
  content: Pick<TournamentContent, "year" | "startsOn">,
  counts: Omit<TournamentRecording, "tournamentId"> = NOTHING,
): Coverage {
  const year = recordingYear(content)
  const skipped = new Set(year == null ? [] : eraOf(year).skippedSteps)
  const expected = counts.games + counts.missing
  const measured = COVERED_PARTS.filter((part) => !skipped.has(part) && counts.due[part] > 0)
  const counted = measured.filter((part) => !LEFT_OUT.has(part))
  const ratio = (part: CoveredPart) => counts[part] / counts.due[part]
  const shares = Object.fromEntries(
    COVERED_PARTS.map((part) => [part, expected && measured.includes(part) ? percent(ratio(part)) : null]),
  ) as Coverage["shares"]
  return {
    games: counts.games,
    missing: counts.missing,
    changed: counts.changed,
    shares,
    whole:
      expected && counted.length ? percent(counted.reduce((sum, part) => sum + ratio(part), 0) / counted.length) : null,
  }
}

export const shareOf = (coverage: Coverage, measure: CoverageMeasure) =>
  measure === "ALL" ? coverage.whole : coverage.shares[measure]
