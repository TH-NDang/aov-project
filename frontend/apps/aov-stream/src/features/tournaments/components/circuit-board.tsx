import { useMemo } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { circuitRows } from "../../../lib/circuit-rows"
import { CircuitName } from "./circuit-name"
import { CircuitSeason } from "./circuit-season"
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
                        <CircuitSeason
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
