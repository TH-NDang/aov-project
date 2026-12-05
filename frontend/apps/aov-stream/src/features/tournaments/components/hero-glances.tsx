import { createContext, useCallback, useContext, type ReactElement, type ReactNode } from "react"
import { HoverCard, HoverCardArrow, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FeedHero } from "../../../lib/game-feed"
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { HeroPeek } from "./hero-peek"
import type { StatsData } from "./stats-data"
import "./hero-glances.css"

/** The line that leads to a hero, wrapped in whatever shows the hero at a glance on this screen. */
type HeroGlance = (hero: FeedHero, line: ReactElement) => ReactElement

const Glance = createContext<HeroGlance | null>(null)

/** The card beside a face on a wide screen, its point towards the face. */
function HeroPeekCard({ data, hero }: { data: StatsData; hero: FeedHero }) {
  return (
    <HoverCardContent side="top" align="center" sideOffset={10} collisionPadding={12} className="tn-hero-glance">
      <HoverCardArrow asChild width={20} height={10}>
        <svg className="tn-hero-glance-arrow" viewBox="0 0 20 10" aria-hidden="true">
          <path d="M0 0 10 10 20 0" />
        </svg>
      </HoverCardArrow>
      <HeroPeek data={data} hero={hero} />
    </HoverCardContent>
  )
}

/**
 * The faces of the hero wall, the lanes and the bans show their hero's numbers at a glance first: on a wide screen a
 * card opens over the face pointed at; on a phone a tap opens the card in a sheet, which holds the way on to the hero's
 * page. A click with a key held still opens the page.
 */
export function HeroGlances({ data, children }: { data: StatsData; children: ReactNode }) {
  const { text } = useStreamLocale()
  const sheet = useGlanceSheet<FeedHero>()
  const { compact, opens } = sheet
  const glance = useCallback<HeroGlance>(
    (hero, line) =>
      compact ? (
        opens(hero, line)
      ) : (
        <HoverCard openDelay={280} closeDelay={120}>
          <HoverCardTrigger asChild>{line}</HoverCardTrigger>
          <HeroPeekCard data={data} hero={hero} />
        </HoverCard>
      ),
    [compact, opens, data],
  )
  return (
    <Glance.Provider value={glance}>
      {children}
      {compact && (
        <PublicDrawer {...sheet.root}>
          <PublicDrawerContent title={text("Xem nhanh tướng", "Hero at a glance")} {...sheet.content}>
            {/* The page stays under the sheet, so a way out of the card closes it. */}
            <div
              className="tn-hero-glance-sheet"
              onClick={(event) => (event.target as Element).closest("a") && sheet.close()}
            >
              {sheet.shown && <HeroPeek data={data} hero={sheet.shown} />}
            </div>
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </Glance.Provider>
  )
}

/** A face or a name that leads to a hero (a link), shown at a glance where the statistics offer it. */
export function HeroGlanced({ hero, children }: { hero: FeedHero; children: ReactElement }) {
  const glance = useContext(Glance)
  return glance ? glance(hero, children) : children
}
