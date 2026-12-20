import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import { journeyEnd, type JourneyEnd, type JourneyStop } from "../../../lib/bracket-journey"
import { bracketRoundName, type BracketLayout } from "../../../lib/bracket-model"
import { trailLegs, type TrailMeasures } from "../../../lib/bracket-trail"
import { competitionMatchHref } from "../../../lib/match-model"
import { Tip } from "../../../components/stream-tip"
import "./bracket-journey.css"

const ENDS: Record<JourneyEnd, readonly [vi: string, en: string] | null> = {
  champion: ["Vô địch", "Champion"],
  "runner-up": ["Á quân", "Runner-up"],
  out: ["Dừng bước", "Knocked out"],
  open: null,
}

/** A team's way through the bracket in words: every match in order, its opponent and its score. */
export function JourneyStrip({
  view,
  layout,
  teamId,
  stops,
  onClose,
}: {
  view: CompetitionView
  layout: BracketLayout
  teamId: string
  stops: JourneyStop[]
  /** Lets the way go. */
  onClose?: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const team = view.content.teams[teamId]
  // Where no match leads to another, a lost one says nothing of what comes next.
  const end = layout.links.length ? journeyEnd(layout, stops) : "open"
  const word = ENDS[end]
  return (
    <div className="tn-journey" data-end={end} aria-live="polite">
      <p className="tn-journey-team">
        <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || team?.name || "?"} />
        <span>
          <b>
            <TeamName team={team} />
          </b>
          {word && (
            <small>
              {end === "champion" && <StreamIcon name="trophy" size={14} />}
              {text(word[0], word[1])}
            </small>
          )}
        </span>
      </p>
      <ol>
        {stops.map((stop, index) => {
          const { entry } = stop.node
          const rival = stop.opponentId ? view.content.teams[stop.opponentId] : undefined
          return (
            <li key={entry.match.key} data-outcome={stop.outcome ?? undefined}>
              <Link to={competitionMatchHref(entry.competition.id, entry.match.key)}>
                <span className="tn-journey-number">{index + 1}</span>
                <span className="tn-journey-round">{bracketRoundName(stop.node.round, languageTag)}</span>
                <span className="tn-journey-rival">
                  <b>{stop.score ? `${stop.score[0]}–${stop.score[1]}` : "vs"}</b>
                  <span>{rival?.shortName || rival?.name || text("Chờ xác định", "TBD")}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
      {onClose && (
        <Tip label={text("Thôi xem đường đi", "Stop following the way")}>
          <button
            type="button"
            className="tn-journey-close"
            onClick={onClose}
            aria-label={text("Thôi xem đường đi", "Stop following the way")}
          >
            <StreamIcon name="close" size={16} />
          </button>
        </Tip>
      )}
    </div>
  )
}

/**
 * A team's way drawn over the bracket as one line of light: solid where it won and went on, lying on the connector of
 * that win; dashed where it fell to the lower bracket; gold when the way ends with the title.
 */
export function JourneyTrail({
  stops,
  end,
  measures,
}: {
  stops: JourneyStop[]
  end: JourneyEnd
  measures: TrailMeasures
}) {
  if (!measures.card) return null
  return (
    <svg className="tn-trail" data-end={end} aria-hidden="true">
      {trailLegs(stops, measures).map((leg, index) => (
        <path
          key={leg.key}
          d={leg.d}
          // A fall's dashes are measured in pixels, so only a line that runs in is measured as one.
          pathLength={leg.fell ? undefined : 1}
          data-fell={leg.fell || undefined}
          style={{ animationDelay: `${index * 140}ms` }}
        />
      ))}
    </svg>
  )
}

/** The width of a card on screen, which the sheet sets from the room there is. */
export function useCardWidth(columns: number, gap: number) {
  const plan = useRef<HTMLDivElement>(null)
  const [card, setCard] = useState(0)
  useEffect(() => {
    const element = plan.current
    if (!element) return
    const measure = () => setCard((element.offsetWidth + gap) / columns - gap)
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [columns, gap])
  return { plan, card }
}
