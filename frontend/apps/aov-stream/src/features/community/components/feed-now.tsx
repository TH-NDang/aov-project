import { useMemo } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { CompetitionClock, CompetitionLogo } from "../../../components/competition-card"
import { competitionStatusLabels } from "../../../components/community-ui"
import { ScoreRibbon } from "../../../components/score-ribbon"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus } from "../../../lib/competition-model"
import { aheadCompetitions } from "../../../lib/directory-model"
import { competitionCatalogQuery } from "../../../lib/tournament-api"
import { CompetitionName } from "../../../components/competition-name"
import { useNow } from "../../../lib/use-now"
import { LiveRow } from "./community-live"
import { Tip } from "../../../components/stream-tip"
import "./feed-now.css"

/** Events a phone's feed names at its top: those on now, then the next to start. */
const EVENTS = 4

/**
 * What is happening in the scene, over the posts of the feed: the pages broadcasting now, then the tournaments under
 * one heading that leads to the whole schedule: the events on now or next, and every event's matches in one line (on
 * now, next, then the latest results). A wide screen keeps the events in its side column, so only a phone shows them
 * here.
 */
export function FeedNow() {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const catalog = useQuery(competitionCatalogQuery)
  const items = useMemo(() => catalog.data ?? [], [catalog.data])
  return (
    <div className="fd-now">
      <LiveRow />
      {items.length > 0 && (
        <section className="fd-play" aria-labelledby="feed-play">
          <div className="fd-head">
            <h2 id="feed-play" className="hub-card-title">
              {text("Giải đấu", "Tournaments")}
            </h2>
            <Link className="fd-more" to="/competitions?tab=schedule">
              {text("Lịch & kết quả", "Schedule & results")}
              <StreamIcon name="chevronRight" size={14} />
            </Link>
          </div>
          {compact && <FeedEvents items={items} />}
          <ScoreRibbon items={items} bare />
        </section>
      )}
    </div>
  )
}

/** The events on now or next as a row of small cards, each opening its event; the last leads to every event. */
function FeedEvents({ items }: { items: CompetitionView[] }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const ahead = useMemo(() => aheadCompetitions(items, now).slice(0, EVENTS), [items, now])
  if (!ahead.length) return null
  return (
    <ul className="fd-events" aria-label={text("Giải đang và sắp diễn ra", "Current and upcoming tournaments")}>
      {ahead.map((view) => {
        const { tournament } = view.content
        const status = competitionStatus(view.content, now)
        return (
          <li key={view.id}>
            <Tip label={tournament.name} cut>
              <Link to={`/competitions/${view.id}`}>
                <CompetitionLogo
                  name={tournament.name}
                  url={tournament.logoUrl}
                  darkUrl={tournament.logoDarkUrl}
                  circuit={view.content.circuit}
                />
                <span>
                  <strong>
                    <CompetitionName view={view} />
                  </strong>
                  <small>
                    {status && <b data-status={status}>{competitionStatusLabels()[status]}</b>}
                    <CompetitionClock entry={view} />
                  </small>
                </span>
              </Link>
            </Tip>
          </li>
        )
      })}
      <li data-all="">
        <Link to="/competitions">
          {text("Tất cả giải", "All tournaments")}
          <StreamIcon name="chevronRight" size={14} />
        </Link>
      </li>
    </ul>
  )
}
