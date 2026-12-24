import { useMemo } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { CompetitionClock } from "../../../components/competition-card"
import { Crest } from "../../../components/crest"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { circuitRows, type RowSeason } from "../../../lib/season-map"
import { seasonName, seasonOfYear } from "../../../lib/season-name"
import { CircuitName } from "./circuit-name"
import "./circuit-board.css"

/**
 * The main circuits, a line each, over the last three years, the newest first: the champion of every season under its
 * year. A season that is on or next has a place of its own, still empty. On a phone the years slide past the names of the
 * circuits, a year at a time.
 */
export function CircuitBoard({ items, all }: { items: CompetitionView[]; all: string }) {
  const { text } = useStreamLocale()
  const { years, rows } = useMemo(() => circuitRows(items), [items])
  if (!rows.length) return null
  return (
    <section className="tn-board" aria-labelledby="circuits-board">
      <div className="tn-board-head">
        <h2 id="circuits-board">{text("Hệ thống giải", "Circuits")}</h2>
        <Link to={all}>
          {text("Xem tất cả", "See all")}
          <StreamIcon name="chevronRight" size={14} />
        </Link>
      </div>
      <div className="tn-board-years" role="region" aria-labelledby="circuits-board" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">{text("Hệ thống giải", "Circuit")}</span>
              </th>
              {years.map((year) => (
                <th key={year} scope="col">
                  {year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  <CircuitName view={row.view} className="tn-board-name" />
                </th>
                {row.years.map((seasons, at) => (
                  <td key={years[at]}>
                    <ol>
                      {seasons.map((season) => (
                        <Season
                          key={season.view.id}
                          season={season}
                          year={years[at]!}
                          holder={season.view.id === row.holder}
                        />
                      ))}
                    </ol>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Season({
  season: { view, winner, status },
  year,
  holder,
}: {
  season: RowSeason
  year: number
  holder: boolean
}) {
  const { text, eventName } = useStreamLocale()
  const { circuit, plan, tournament } = view.content
  const name = eventName(seasonOfYear(seasonName(tournament.name, circuit?.name || plan.circuit), year)).replace(
    /^Mùa (?!\d)/,
    "",
  )
  if (!winner)
    return (
      <li className="tn-board-season" data-open="">
        <Link to={`/competitions/${view.id}`}>
          <span className="tn-board-slot" data-on={status === "ONGOING" || undefined} aria-hidden="true" />
          <span className="tn-board-words">
            <strong>{status === "ONGOING" ? text("Đang diễn ra", "On now") : text("Sắp diễn ra", "Next")}</strong>
            {status === "ONGOING" ? name && <small>{name}</small> : <CompetitionClock entry={view} />}
          </span>
        </Link>
      </li>
    )
  return (
    <li className="tn-board-season" data-holder={holder || undefined}>
      <Tip
        label={holder ? text(`${winner.name}, đương kim vô địch`, `${winner.name}, the holder`) : winner.name}
        line={tournament.name}
      >
        <Link to={`/competitions/${view.id}`}>
          <Crest team={winner} />
          <span className="tn-board-words">
            <strong>{winner.shortName || winner.name}</strong>
            {name && <small>{name}</small>}
          </span>
        </Link>
      </Tip>
    </li>
  )
}
