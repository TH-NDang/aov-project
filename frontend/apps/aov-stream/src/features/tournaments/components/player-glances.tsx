import { createContext, useCallback, useContext, type ReactElement, type ReactNode } from "react"
import type { CompetitionView, RosterMembershipContent } from "@aov/community-contracts"
import { HoverCard, HoverCardArrow, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { useStreamLocale } from "../../../components/stream-locale"
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { PlayerPeek } from "./player-peek"
import "./player-glances.css"

/** The name that leads to a player, wrapped in whatever shows the player at a glance on this screen. */
type PlayerGlance = (row: RosterMembershipContent, line: ReactElement) => ReactElement

const Glance = createContext<PlayerGlance | null>(null)

/** The card beside a name on a wide screen, its point towards the name. */
function PlayerPeekCard({ view, row }: { view: CompetitionView; row: RosterMembershipContent }) {
  return (
    <HoverCardContent side="top" align="start" sideOffset={10} collisionPadding={12} className="tn-player-glance">
      <HoverCardArrow asChild width={20} height={10}>
        <svg className="tn-player-glance-arrow" viewBox="0 0 20 10" aria-hidden="true">
          <path d="M0 0 10 10 20 0" />
        </svg>
      </HoverCardArrow>
      <PlayerPeek view={view} row={row} />
    </HoverCardContent>
  )
}

/**
 * Every name of a roster shows its player at a glance first: on a wide screen a card opens over the name pointed at; on
 * a phone a tap opens the card in a sheet, which holds the way on to the player's page. A click with a key held still
 * opens the page.
 */
export function PlayerGlances({ view, children }: { view: CompetitionView; children: ReactNode }) {
  const { text } = useStreamLocale()
  const sheet = useGlanceSheet<RosterMembershipContent>()
  const { compact, opens } = sheet
  const glance = useCallback<PlayerGlance>(
    (row, line) =>
      compact ? (
        opens(row, line)
      ) : (
        <HoverCard openDelay={280} closeDelay={120}>
          <HoverCardTrigger asChild>{line}</HoverCardTrigger>
          <PlayerPeekCard view={view} row={row} />
        </HoverCard>
      ),
    [compact, opens, view],
  )
  return (
    <Glance.Provider value={glance}>
      {children}
      {compact && (
        <PublicDrawer {...sheet.root}>
          <PublicDrawerContent title={text("Xem nhanh tuyển thủ", "Player at a glance")} {...sheet.content}>
            {/* A way out of the card leaves the page, so it closes the sheet first. */}
            <div
              className="tn-player-glance-sheet"
              onClick={(event) => (event.target as Element).closest("a") && sheet.close()}
            >
              {sheet.shown && <PlayerPeek view={view} row={sheet.shown} />}
            </div>
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </Glance.Provider>
  )
}

/** A name that leads to a player (a link), shown at a glance where the page offers it. */
export function PlayerGlanced({ row, children }: { row: RosterMembershipContent; children: ReactElement }) {
  const glance = useContext(Glance)
  return glance ? glance(row, children) : children
}
