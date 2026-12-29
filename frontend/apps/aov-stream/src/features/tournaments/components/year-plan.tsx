import { useMemo } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { OTHER_GAME_EVENTS } from "@aov/community-contracts/other-games"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import { roadmapOf } from "../../../lib/roadmaps"
import { useEntryState } from "../../../lib/use-entry-state"
import { openingYear, yearPlans } from "../../../lib/year-plan"
import { RoadmapSource } from "./roadmap-source"
import { YearBar } from "./year-bar"
import { YearMonths } from "./year-months"
import { YearTracks } from "./year-tracks"
import "./year-plan.css"

/**
 * The calendar of a year while something of it is still to come: a computer lays the events along the twelve months, a
 * line per region, a phone lists them month by month. Where the events were entered from an organizer's roadmap, its
 * picture and article stand under them.
 */
export function YearPlan({ items }: { items: CompetitionView[] }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const plans = useMemo(() => yearPlans(items, Date.now(), OTHER_GAME_EVENTS), [items])
  const [chosen, choose] = useEntryState<number | null>("year-plan", null)
  const plan = plans.find(({ year }) => year === (chosen ?? openingYear(plans))) ?? plans[0]
  if (!plan) return null
  const roadmap = items.map(roadmapOf).find((from) => from?.year === plan.year)
  return (
    <section className="tn-directory-part" aria-labelledby="year-plan">
      <div className="tn-heading" data-flush="">
        <h2 id="year-plan">{text(`Lịch năm ${plan.year}`, `${plan.year} calendar`)}</h2>
        {compact ? (
          <p className="tn-year-key">{text("Nhấn giữ để xem thời gian", "Hold to see when")}</p>
        ) : (
          plan.expected && (
            <p className="tn-year-key">
              <YearBar months={3} />
              {text("Tháng dự kiến, chưa có ngày", "Expected months, no dates yet")}
            </p>
          )
        )}
        {plans.length > 1 && (
          <div className="hub-pills" role="group" aria-label={text("Chọn năm", "Choose a year")}>
            {plans.map(({ year }) => (
              <button key={year} type="button" aria-pressed={year === plan.year} onClick={() => choose(year)}>
                {year}
              </button>
            ))}
          </div>
        )}
      </div>
      {compact ? <YearMonths plan={plan} /> : <YearTracks plan={plan} />}
      {roadmap && (
        <div className="tn-year-source">
          <RoadmapSource roadmap={roadmap} />
        </div>
      )}
    </section>
  )
}
