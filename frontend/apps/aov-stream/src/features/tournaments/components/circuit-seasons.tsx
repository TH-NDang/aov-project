import type { CSSProperties } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView, ReferenceName } from "@aov/community-contracts"
import { eventDays } from "../../../components/community-ui"
import { CompetitionLogo } from "../../../components/competition-card"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { yearOf } from "../../../lib/circuit-rows"
import { firstThree } from "../../../lib/podium"
import { circuitSeasons } from "../../../lib/region-circuit"
import { seasonAndYear, shortCompetitionName } from "../../../lib/season-name"
import { circuitCompetitionsQuery } from "../../../lib/tournament-api"
import "./circuit-seasons.css"

/**
 * The seasons of a circuit in its card, a short list that scrolls down the years. Each is a line of tiles that opens
 * the season: its mark, its year and the words that say so, then its first three, a ring round those that are at the
 * competition being read too. A season not over yet says when it is instead. The card names the circuit just above, so
 * no season is named in full again.
 */
export function CircuitSeasons({ view, circuit }: { view: CompetitionView; circuit: ReferenceName }) {
  const { text, eventName } = useStreamLocale()
  const catalog = useQuery(circuitCompetitionsQuery(circuit.id))
  if (catalog.isPending)
    return (
      <div className="tn-circuit-seasons" aria-busy="true">
        <i className="hub-ref-wait" aria-hidden="true" />
      </div>
    )
  const seasons = circuitSeasons(catalog.data ?? [], view.id)
  if (!seasons.length) return null
  const here = new Set(view.content.plan.entrants.map(({ teamId }) => teamId))
  return (
    <ul className="tn-circuit-seasons" aria-label={text("Các mùa giải", "Seasons")}>
      {seasons.map(({ view: season, status }) => {
        const { tournament } = season.content
        const first = status === "FINISHED" ? firstThree(season) : []
        return (
          <li key={season.id}>
            <Link className="tn-circuit-year" to={`/competitions/${season.id}`}>
              <span className="tn-circuit-door">
                <CompetitionLogo content={season.content} />
                <b aria-hidden="true">
                  {seasonAndYear(eventName(tournament.name), eventName(circuit.name), yearOf(season))}
                </b>
                <span className="sr-only">{eventName(shortCompetitionName(season))}</span>
                <small>{text("Mở trang", "Open")}</small>
              </span>
              {first.length > 0 ? (
                <ol
                  className="tn-circuit-first"
                  style={{ "--tiles": Math.max(3, first.length) } as CSSProperties}
                  aria-label={text("Thứ hạng", "Final places")}
                >
                  {first.map(({ place, team }) => {
                    const present = team.id != null && here.has(team.id)
                    return (
                      <Tip
                        key={team.id ?? team.name}
                        label={team.name}
                        line={present && text("Có mặt ở giải này", "At this tournament")}
                      >
                        <li data-place={place} data-here={present || undefined}>
                          <b className="tn-circuit-place">{place}</b>
                          <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
                          <em>{team.shortName || team.name}</em>
                        </li>
                      </Tip>
                    )
                  })}
                </ol>
              ) : (
                <span className="tn-circuit-when">
                  {status !== "FINISHED" && (
                    <b>{status === "ONGOING" ? text("Đang diễn ra", "On now") : text("Mùa sắp tới", "Next season")}</b>
                  )}
                  {eventDays(tournament)}
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
