import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView, ReferenceName } from "@aov/community-contracts"
import { eventDays } from "../../../components/community-ui"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { firstThree } from "../../../lib/podium"
import { circuitSeasons, seasonsByYear } from "../../../lib/region-circuit"
import { seasonInYear, shortCompetitionName } from "../../../lib/season-name"
import { circuitCompetitionsQuery } from "../../../lib/tournament-api"
import "./circuit-seasons.css"

const PLACES = [1, 2, 3]

/**
 * The seasons of a circuit in its card, a short list that scrolls down the years, with a panel for each year. A season
 * is a line of it that opens the season: its name in that year, then its first three under the medals at the top of the
 * list, a ring round those that are at the competition being read too. A season not over yet says when it is instead.
 * The circuit's mark and the medals stand once, not on every line. In a circuit of one season a year the year itself is
 * the line.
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
  const years = seasonsByYear(circuitSeasons(catalog.data ?? [], view.id))
  if (!years.length) return null
  const here = new Set(view.content.plan.entrants.map(({ teamId }) => teamId))
  const yearly = years.every(({ seasons }) => seasons.length === 1)
  return (
    <div className="tn-circuit-seasons" data-yearly={yearly || undefined}>
      {years.some(({ seasons }) => seasons.some(({ status }) => status === "FINISHED")) && (
        <p className="tn-circuit-medals" aria-hidden="true">
          {PLACES.map((place) => (
            <b key={place} data-place={place}>
              {place}
            </b>
          ))}
        </p>
      )}
      <ul aria-label={text("Các mùa giải", "Seasons")}>
        {years.map(({ year, seasons }) => (
          <li key={year} className="tn-circuit-year">
            {!yearly && <b>{year}</b>}
            <ul>
              {seasons.map(({ view: season, status }) => {
                const { tournament } = season.content
                const first = status === "FINISHED" ? firstThree(season) : []
                const name = seasonInYear(eventName(tournament.name), eventName(circuit.name), year)
                return (
                  <li key={season.id}>
                    <Link className="tn-circuit-season" to={`/competitions/${season.id}`}>
                      <span className="tn-circuit-door">
                        <span className="sr-only">{eventName(shortCompetitionName(season))}</span>
                        {yearly && <b aria-hidden="true">{year}</b>}
                        {name && <span aria-hidden="true">{name}</span>}
                        <small>{text("Mở trang", "Open")}</small>
                      </span>
                      {first.length > 0 ? (
                        PLACES.map((place) => (
                          <span key={place} className="tn-circuit-place" data-place={place}>
                            {first
                              .filter((at) => at.place === place)
                              .map(({ team }) => {
                                const present = team.id != null && here.has(team.id)
                                return (
                                  <Tip
                                    key={team.id ?? team.name}
                                    label={team.name}
                                    line={present && text("Có mặt ở giải này", "At this tournament")}
                                  >
                                    <span data-here={present || undefined}>
                                      <span className="sr-only">{text(`Hạng ${place}`, `Place ${place}`)}</span>
                                      <StreamImage
                                        src={team.logoUrl}
                                        darkSrc={team.logoDarkUrl}
                                        logo
                                        name={team.name}
                                      />
                                      <em>{team.shortName || team.name}</em>
                                    </span>
                                  </Tip>
                                )
                              })}
                          </span>
                        ))
                      ) : (
                        <span className="tn-circuit-when">
                          {status !== "FINISHED" && (
                            <b>
                              {status === "ONGOING"
                                ? text("Đang diễn ra", "On now")
                                : text("Mùa sắp tới", "Next season")}
                            </b>
                          )}
                          {eventDays(tournament)}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}
