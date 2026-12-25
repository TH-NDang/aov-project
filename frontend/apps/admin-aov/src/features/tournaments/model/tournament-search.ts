import type { DocumentView, TournamentContent, TournamentPart } from "@aov/community-contracts"
import { STATUS_LABELS, TIER_LABELS, regionName } from "@/features/esports/model/labels"
import { matchesQuery } from "@/lib/text"

type Entry = DocumentView<TournamentContent>

/**
 * The tournaments a text finds, in the order they came: every word of it is somewhere in the name, code, circuit,
 * region, year, tier, status or parts of each, so one field does the work of a filter for each of them.
 */
export function searchTournaments(
  entries: readonly Entry[],
  text: string,
  {
    circuits,
    parts,
  }: {
    /** The circuit of each tournament, by the tournament's id. */
    circuits: ReadonlyMap<string, { name: string }>
    /** The parts of each main event, by its id. */
    parts: ReadonlyMap<string, readonly TournamentPart[]>
  },
): Entry[] {
  return entries.filter(({ id, content }) => {
    const { name, code, region, year, startsOn, tier, status } = content
    return matchesQuery(
      text,
      name,
      code,
      circuits.get(id)?.name,
      region,
      regionName(region),
      String(year ?? startsOn?.slice(0, 4) ?? ""),
      tier && TIER_LABELS[tier],
      status && STATUS_LABELS[status],
      ...(parts.get(id) ?? []).map((part) => part.name),
    )
  })
}
