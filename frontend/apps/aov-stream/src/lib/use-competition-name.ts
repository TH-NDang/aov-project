import { useCallback } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { shortCompetitionName } from "./season-name"

/**
 * How a competition is named where it is listed: whole on a wide screen, in short on a phone ("AIC 2026" for "Arena of
 * Valor International Championship 2026"), where the whole name would take three lines. The whole name stays the
 * title of the line it is on.
 */
export function useCompetitionName() {
  const compact = usePageLayout() === "compact"
  return useCallback(
    (view: CompetitionView) => (compact ? shortCompetitionName(view) : view.content.tournament.name),
    [compact],
  )
}
