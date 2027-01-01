import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { eventSpan } from "@aov/community-contracts/event-dates"
import type { OtherGame, OtherGameEvent } from "@aov/community-contracts/other-games"

type Entry = DocumentView<TournamentContent>
/** A tournament of another game, which has no record and no page here. */
export type OtherEntry = { id: string; game: OtherGame; content: OtherGameEvent["tournament"] }
export type ComingEntry = Entry | OtherEntry

/** The tournaments that begin in one month (`2027-02`); null for those whose month nobody knows yet. */
export type ComingMonth = { month: string | null; entries: ComingEntry[] }

/**
 * Inside a month the higher tier stands first, and inside a tier the regions keep one order. Those of another game come
 * after every one of the site's own.
 */
const TIERS = ["S", "A", "B", "C", "D"]
const REGIONS = ["VN", "TH", "TW"]
const place = (list: readonly string[], value: string | null | undefined) => {
  const index = list.indexOf(value ?? "")
  return index < 0 ? list.length : index
}

/** Tournaments still to come by the month they begin in, the nearest first and those without a month last. */
export function comingMonths(entries: readonly Entry[], elsewhere: readonly OtherGameEvent[] = []): ComingMonth[] {
  const others = elsewhere.map(({ game, tournament }) => ({ id: tournament.code, game, content: tournament }))
  const months = new Map<string | null, ComingEntry[]>()
  for (const entry of [...entries, ...others]) {
    const month = eventSpan(entry.content)?.from.slice(0, 7) ?? null
    months.set(month, [...(months.get(month) ?? []), entry])
  }
  return [...months]
    .map(([month, entries]) => ({
      month,
      entries: entries.sort(
        (a, b) =>
          Number("game" in a) - Number("game" in b) ||
          place(TIERS, a.content.tier) - place(TIERS, b.content.tier) ||
          place(REGIONS, a.content.region) - place(REGIONS, b.content.region),
      ),
    }))
    .sort((a, b) => (a.month ?? "9999").localeCompare(b.month ?? "9999"))
}

/** When a tournament begins, as short as a cell of a table needs it: "20/2", or "T2" while only its month is known. */
export function shortStart(content: TournamentContent) {
  const span = eventSpan(content)
  if (!span) return null
  const [, month, day] = span.from.split("-").map(Number)
  return span.exact ? `${day}/${month}` : `T${month}`
}
