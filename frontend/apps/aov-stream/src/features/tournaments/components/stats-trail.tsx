import { createContext, useContext, useLayoutEffect } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PlaceSteps, UpLink, type Step } from "../../../components/place-trail"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FeedPeriod } from "../../../lib/game-feed"
import { statsHref, type StatsPart } from "../../../lib/statistics-routes"
import type { StatsData } from "./stats-data"
import { BansUnknown, PART_NAMES, StatsScope } from "./stats-parts"
import "./stats-trail.css"

/** Takes the name of the hero or team the statistics opened on, for the bar of its page on a phone. */
export const StatsTitle = createContext<((name: string) => void) | null>(null)

/**
 * The line over a page of the statistics: one hero or one team, or the list of every hero or the search of the games.
 * On a wide screen it leads up to where the page stands (the list of every hero for a hero, else the overview) by a
 * button that names it, then the page's name where nothing under it says it; at its end the ones before and after it
 * in the order of their list where it has one, and what is counted. Under it how many of the games do not show their
 * bans. On a phone the page has a bar of its own that names it and leads back: the line keeps what is counted and the
 * steps.
 */
export function StatsTrail({
  data,
  periods,
  part,
  current,
  label,
  before,
  after,
}: {
  data: StatsData
  /** The periods that hold something of it; all of them unless told. */
  periods?: FeedPeriod[]
  /**
   * The kind of page it is where a head of its own names it: a hero's stands in the list of every hero, a team's in
   * the overview. A list or the search has none, and the line names it.
   */
  part?: StatsPart
  current: string
  /** What `before` and `after` are. */
  label?: string
  before?: Step | null
  after?: Step | null
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const title = useContext(StatsTitle)
  useLayoutEffect(() => title?.(current), [title, current])
  const scope = data.period?.key
  const steps = <PlaceSteps label={label ?? ""} before={before} after={after} />
  const above = part === "heroes" ? "heroes" : "overview"
  return (
    <div className="tn-stats-trail">
      {compact ? (
        <div className="tn-stats-trail-line">
          <StatsScope data={data} periods={periods} />
          {steps}
        </div>
      ) : (
        <>
          <div className="tn-stats-trail-head">
            <UpLink className="tn-stats-up" to={statsHref(data.view.id, { part: above, scope })}>
              <StreamIcon name="chevronLeft" size={16} />
              {text(...PART_NAMES[above])}
            </UpLink>
            {!part && <h2 className="tn-stats-trail-name">{current}</h2>}
          </div>
          {steps}
          <StatsScope data={data} periods={periods} />
        </>
      )}
      <BansUnknown data={data} />
    </div>
  )
}
