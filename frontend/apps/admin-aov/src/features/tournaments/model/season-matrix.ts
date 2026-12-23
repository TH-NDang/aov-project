import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { recordingYear } from "@/features/esports/model/recording-eras"

type Entry = DocumentView<TournamentContent>

/** The circuit a tournament's plan names: its page (and the page's code once read), or only the name while no page is linked. */
export type CircuitRef = { id: string; name: string; code?: string }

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

/** The years the tournaments span, the latest first; those without a year come last, under null. */
export function matrixYears(entries: readonly Entry[]): (number | null)[] {
  const years = [...new Set(entries.map(seasonYear))]
  return years.sort((a, b) => (b ?? -Infinity) - (a ?? -Infinity))
}
