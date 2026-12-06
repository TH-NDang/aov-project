import { useCallback, type ReactNode } from "react"
import { HoverCard, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { MatchGlanceProvider, type MatchGlance } from "../../../components/match-glance"
import { useStreamLocale } from "../../../components/stream-locale"
import type { CompetitionMatch } from "../../../lib/match-model"
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { MatchPeek, MatchPeekCard } from "./match-peek"

/**
 * Every line of the page that leads to a match shows it at a glance first: on a wide screen its card opens beside the
 * line pointed at; on a phone a tap opens the card in a sheet, where the way on to the match's page is. A click with
 * a key held still opens the page, and so does a line of a page without this.
 */
export function MatchGlances({ children }: { children: ReactNode }) {
  const { text } = useStreamLocale()
  const sheet = useGlanceSheet<CompetitionMatch>()
  const { compact, opens } = sheet
  const glance = useCallback<MatchGlance>(
    (entry, line, place) =>
      compact ? (
        opens(entry, line)
      ) : (
        <HoverCard openDelay={280} closeDelay={120}>
          <HoverCardTrigger asChild>{line}</HoverCardTrigger>
          <MatchPeekCard entry={entry} below={place === "below"} />
        </HoverCard>
      ),
    [compact, opens],
  )
  return (
    <MatchGlanceProvider value={glance}>
      {children}
      {compact && (
        <PublicDrawer {...sheet.root}>
          <PublicDrawerContent title={text("Xem nhanh trận đấu", "Match at a glance")} {...sheet.content}>
            {sheet.shown && <MatchPeek entry={sheet.shown} />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </MatchGlanceProvider>
  )
}
