import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { recordingYear } from "@/features/esports/model/recording-eras"
import type { CircuitRef } from "./tournament-groups"

type Entry = DocumentView<TournamentContent>

/** The tournaments of one circuit by year. A tournament of no circuit is a line of its own, under its own name. */
export type OverviewRow = {
  key: string
  name: string
  circuit: CircuitRef | null
  /** The region all its tournaments were played for; null when they differ. */
  region: string | null
  entries: Entry[]
}

/** The year a tournament stands under; null when neither its record nor its dates tell. */
export const overviewYear = (entry: Entry) => recordingYear(entry.content)

/** A line for each circuit, in the order its first tournament has in the list. */
export function overviewRows(entries: readonly Entry[], circuitOf: ReadonlyMap<string, CircuitRef>): OverviewRow[] {
  const rows = new Map<string, OverviewRow>()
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
export function overviewYears(entries: readonly Entry[]): (number | null)[] {
  const years = [...new Set(entries.map(overviewYear))]
  return years.sort((a, b) => (b ?? -Infinity) - (a ?? -Infinity))
}
