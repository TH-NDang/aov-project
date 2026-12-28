import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile } from "@aov/community-contracts"
import { circuitMarkOf, eventMarkOf, type CircuitMarkId } from "@aov/ui/lib/circuit-marks"
import { useCompetitionPages } from "@/features/community/directory/directory-api"
import { useActorKey } from "@/features/esports/data/use-esports-data"
import { competitionApi, competitionKeys, type PlanIndexEntry } from "./competition-api"

/** The circuit pages, whose codes find the marks drawn for them. */
export const useCircuitPages = (enabled = true) => useCompetitionPages("CIRCUIT", enabled)

/** The mark of each tournament's circuit by the tournament's id, for the tournaments whose circuit has one drawn. */
export function circuitMarksOf(
  plans: readonly Pick<PlanIndexEntry, "id" | "circuitPageId">[] | undefined,
  pages: readonly Pick<CommunityProfile, "id" | "code">[] | undefined,
): ReadonlyMap<string, CircuitMarkId> {
  const ofPage = new Map<string, CircuitMarkId>()
  for (const page of pages ?? []) {
    const mark = circuitMarkOf(page.code)
    if (mark) ofPage.set(page.id, mark)
  }
  const marks = new Map<string, CircuitMarkId>()
  for (const { id, circuitPageId } of plans ?? []) {
    const mark = circuitPageId ? ofPage.get(circuitPageId) : undefined
    if (mark) marks.set(id, mark)
  }
  return marks
}

/** The mark a tournament shows: its circuit's, or its own, found by its code, where it belongs to no circuit. */
export const tournamentMark = (
  marks: ReadonlyMap<string, CircuitMarkId>,
  id: string,
  code: string | null | undefined,
) => marks.get(id) ?? eventMarkOf(null, code)

/**
 * The marks Admin shows for seasons, by the tournament's id: a season of a circuit that has a mark drawn shows that
 * mark where its own logo stood. The tournament list reads the same plans and pages, so this asks for nothing more.
 * Empty while they load, and for an editor who may not read them, who then sees the logos. Without `enabled` nothing
 * is asked for.
 */
export function useCircuitMarks(enabled = true) {
  const actorKey = useActorKey()
  const plans = useQuery({ queryKey: competitionKeys.summaries(actorKey), queryFn: competitionApi.summaries, enabled })
  const pages = useCircuitPages(enabled)
  return useMemo(() => circuitMarksOf(plans.data, pages.data?.items), [plans.data, pages.data])
}
