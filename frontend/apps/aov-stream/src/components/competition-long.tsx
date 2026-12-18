import type { CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { shortCompetitionName } from "../lib/season-name"
import "./competition-long.css"

/**
 * What a competition's short name stands for, on the line under it, where a phone names it in short ("AIC 2026" over
 * "Arena of Valor International Championship"): a reader who does not know the short form reads it without a tap.
 * Nothing on a wide screen, which names it whole, or where the short name is the whole one.
 */
export function CompetitionLong({ view }: { view: CompetitionView }) {
  const compact = usePageLayout() === "compact"
  const long = view.content.circuit?.name
  if (!compact || !long || shortCompetitionName(view) === view.content.tournament.name) return null
  return <small className="hub-comp-long">{long}</small>
}
