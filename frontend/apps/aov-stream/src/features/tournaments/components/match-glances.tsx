import { cloneElement, useCallback, useState, type MouseEvent, type ReactElement, type ReactNode } from "react"
import { HoverCard, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { MatchGlanceProvider, type MatchGlance } from "../../../components/match-glance"
import { useStreamLocale } from "../../../components/stream-locale"
import type { CompetitionMatch } from "../../../lib/match-model"
import { MatchPeek, MatchPeekCard } from "./match-peek"

type Line = ReactElement<{ onClick?: (event: MouseEvent) => void }>

/**
 * Every line of the page that leads to a match shows it at a glance first: on a wide screen its card opens beside the
 * line pointed at; on a phone a tap opens the card in a sheet, where the way on to the match's page is. A click with
 * a key held still opens the page, and so does a line of a page without this.
 */
export function MatchGlances({ children }: { children: ReactNode }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [shown, setShown] = useState<CompetitionMatch | null>(null)
  const glance = useCallback<MatchGlance>(
    (entry, line, place) => {
      if (compact) {
        const own = (line as Line).props.onClick
        return cloneElement(line as Line, {
          onClick: (event: MouseEvent) => {
            own?.(event)
            if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
            event.preventDefault()
            setShown(entry)
          },
        })
      }
      return (
        <HoverCard openDelay={280} closeDelay={120}>
          <HoverCardTrigger asChild>{line}</HoverCardTrigger>
          <MatchPeekCard entry={entry} below={place === "below"} />
        </HoverCard>
      )
    },
    [compact],
  )
  return (
    <MatchGlanceProvider value={glance}>
      {children}
      {compact && (
        <PublicDrawer open={shown != null} onOpenChange={(open) => !open && setShown(null)}>
          <PublicDrawerContent title={text("Xem nhanh trận đấu", "Match at a glance")}>
            {shown && <MatchPeek entry={shown} />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </MatchGlanceProvider>
  )
}
