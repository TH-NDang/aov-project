import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { eventSpan } from "@aov/community-contracts/event-dates"
import { recordingYear } from "@/features/esports/model/recording-eras"

type Entry = DocumentView<TournamentContent>

/**
 * The circuit a tournament's plan names: its page (with the page's code and short name once read), or only the name while
 * no page is linked.
 */
export type CircuitRef = { id: string; name: string; shortName?: string; code?: string }

/** The tournaments of one circuit by year. A tournament of no circuit is a line of its own, under its own name. */
export type MatrixRow = {
  key: string
  name: string
  circuit: CircuitRef | null
  /** The region all its tournaments were played for; null when they differ. */
  region: string | null
  entries: Entry[]
}

/** The year a tournament stands under; null when neither its record nor its dates tell. */
export const seasonYear = (entry: Entry) => recordingYear(entry.content)

/** A line for each circuit, in the order its first tournament has in the list. */
export function matrixRows(entries: readonly Entry[], circuitOf: ReadonlyMap<string, CircuitRef>): MatrixRow[] {
  const rows = new Map<string, MatrixRow>()
  for (const entry of entries) {
    const circuit = circuitOf.get(entry.id) ?? null
    const key = circuit?.id ?? entry.id
    const row = rows.get(key)
    if (!row) {
      const name = circuit?.name ?? entry.content.name
      rows.set(key, { key, name, circuit, region: entry.content.region, entries: [entry] })
      continue
    }
    row.entries.push(entry)
    if (row.region !== entry.content.region) row.region = null
  }
  return [...rows.values()]
}

/** The lines of one region; null stands for the circuits played between regions. */
export type MatrixGroup = { region: string | null; rows: MatrixRow[] }

const BETWEEN_REGIONS = ["GLOBAL", "ASIA", "SEA"]

/** The lines by region, those between regions first, so that the leagues of a country stand together. */
export function matrixGroups(rows: readonly MatrixRow[]): MatrixGroup[] {
  const groups = new Map<string | null, MatrixRow[]>([[null, []]])
  for (const row of rows) {
    const region = row.region && !BETWEEN_REGIONS.includes(row.region) ? row.region : null
    groups.set(region, [...(groups.get(region) ?? []), row])
  }
  return [...groups].filter(([, rows]) => rows.length).map(([region, rows]) => ({ region, rows }))
}

/** The seasons of a line in one year, the latest first, those still to come included. */
export function seasonsOf(row: MatrixRow, year: number | null) {
  const start = (entry: Entry) => eventSpan(entry.content)?.from ?? ""
  return row.entries.filter((entry) => seasonYear(entry) === year).sort((a, b) => start(b).localeCompare(start(a)))
}

/** The years the tournaments span, the latest first; those without a year come last, under null. */
export function matrixYears(entries: readonly Entry[]): (number | null)[] {
  const years = [...new Set(entries.map(seasonYear))]
  return years.sort((a, b) => (b ?? -Infinity) - (a ?? -Infinity))
}
