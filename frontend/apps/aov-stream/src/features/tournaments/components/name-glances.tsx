import { useCallback, type ReactNode } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { NameGlanceProvider, type NameGlance, type NameKind } from "../../../components/name-glance"
import { useStreamLocale } from "../../../components/stream-locale"
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { CardArrow } from "../../../components/card-arrow"
import { PlayerPeek } from "./player-peek"
import { TeamPeek } from "./team-peek"
import "./name-glances.css"

type Named = { kind: NameKind; id: string }

/** A player's line of the competition's rosters: the one they start in, where they are on more than one. */
function rosterRow(view: CompetitionView, playerId: string) {
  const rows = view.content.rosters.filter((row) => row.playerId === playerId)
  return rows.find((row) => row.status === "ACTIVE") ?? rows[0] ?? null
}

/** Whether the competition knows enough of a team or a player to show a card of them. */
const known = (view: CompetitionView, { kind, id }: Named) =>
  kind === "TEAM" ? !!view.content.teams[id] : !!rosterRow(view, id)

/** The card of a team or a player. The names inside it only open their pages: a card does not open another. */
function NameCard({ view, kind, id }: Named & { view: CompetitionView }) {
  const row = kind === "PLAYER" ? rosterRow(view, id) : null
  return (
    <NameGlanceProvider value={null}>
      {kind === "TEAM" ? <TeamPeek view={view} teamId={id} /> : row && <PlayerPeek view={view} row={row} />}
    </NameGlanceProvider>
  )
}

/**
 * Every name of the page that leads to a team or a player of the competition shows them at a glance first: on a wide
 * screen a card opens over the name pointed at, its point towards the name; on a phone a tap opens the card in a sheet,
 * which holds the way on to their page. A click with a key held still opens the page, and so does a name the
 * competition knows nothing more of, or any name before the competition is read.
 */
export function NameGlances({ view, children }: { view: CompetitionView | null | undefined; children: ReactNode }) {
  const { text } = useStreamLocale()
  const sheet = useGlanceSheet<Named>()
  const { compact, opens } = sheet
  const glance = useCallback<NameGlance>(
    (kind, id, line) => {
      if (!view || !known(view, { kind, id })) return line
      if (compact) return opens({ kind, id }, line)
      return (
        <HoverCard openDelay={280} closeDelay={120}>
          <HoverCardTrigger asChild>{line}</HoverCardTrigger>
          <HoverCardContent side="top" align="start" sideOffset={10} collisionPadding={12} className="tn-name-glance">
            <CardArrow />
            <div className="tn-name-glance-body">
              <NameCard view={view} kind={kind} id={id} />
            </div>
          </HoverCardContent>
        </HoverCard>
      )
    },
    [compact, opens, view],
  )
  const shown = sheet.shown
  return (
    <NameGlanceProvider value={view ? glance : null}>
      {children}
      {compact && view && (
        <PublicDrawer {...sheet.root}>
          <PublicDrawerContent
            title={
              shown?.kind === "TEAM"
                ? text("Xem nhanh đội", "Team at a glance")
                : text("Xem nhanh tuyển thủ", "Player at a glance")
            }
            {...sheet.content}
          >
            {/* A way out of the card leaves the page, so it closes the sheet first. */}
            <div
              className="tn-name-glance-sheet"
              onClick={(event) => (event.target as Element).closest("a") && sheet.close()}
            >
              {shown && <NameCard view={view} {...shown} />}
            </div>
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </NameGlanceProvider>
  )
}
