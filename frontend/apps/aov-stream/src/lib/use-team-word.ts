import { useCallback } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"

/** A team's name inside a sentence, where `TeamName` cannot stand: whole on a wide screen, in short on a phone. */
export function useTeamWord() {
  const compact = usePageLayout() === "compact"
  return useCallback(
    (team: { name: string; shortName?: string | null }) => (compact && team.shortName) || team.name,
    [compact],
  )
}
