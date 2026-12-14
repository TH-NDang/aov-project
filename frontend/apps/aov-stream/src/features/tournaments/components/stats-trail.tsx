import { createContext, useContext, useLayoutEffect } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PlaceSteps, PlaceTrail, type Step } from "../../../components/place-trail"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FeedPeriod } from "../../../lib/game-feed"
import { statsHref, type StatsPart } from "../../../lib/statistics-routes"
import type { StatsData } from "./stats-data"
import { BansUnknown, PART_NAMES, StatsScope } from "./stats-parts"
import "./stats-trail.css"

/** Takes the name of the hero or team the statistics opened on, for the bar of its page on a phone. */
export const StatsTitle = createContext<((name: string) => void) | null>(null)

/**
 * Where one hero or one team stands in the statistics: the ways up, the ones before and after it in the order of their
 * list, and at the end of the line what is counted; under it how many of the games do not show their bans. On a phone
 * it is a page of its own, whose bar names it and leads back: the line keeps what is counted and the steps.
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
  part: StatsPart
  current: string
  /** What `before` and `after` are. */
  label: string
  before: Step | null
  after: Step | null
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const title = useContext(StatsTitle)
  useLayoutEffect(() => title?.(current), [title, current])
  const scope = data.period?.key
  const steps = <PlaceSteps label={label} before={before} after={after} />
  return (
    <div className="tn-stats-trail">
      {compact ? (
        <div className="tn-stats-trail-line">
          <StatsScope data={data} periods={periods} />
          {steps}
        </div>
      ) : (
        <>
          <PlaceTrail
            places={[
              { to: statsHref(data.view.id, { scope }), name: text("Thống kê", "Statistics") },
              { to: statsHref(data.view.id, { part, scope }), name: text(...PART_NAMES[part]) },
            ]}
            current={<span className="tn-stats-trail-name">{current}</span>}
            steps={steps}
          />
          <StatsScope data={data} periods={periods} />
        </>
      )}
      <BansUnknown data={data} />
    </div>
  )
}
