import { Link } from "react-router"
import { expectedMonthsText } from "@aov/community-contracts/event-dates"
import { CompetitionClock } from "../../../components/competition-card"
import { Crest } from "../../../components/crest"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { RowSeason } from "../../../lib/circuit-rows"
import { isOver } from "../../../lib/competition-model"
import { seasonInYear } from "../../../lib/season-name"
import "./circuit-season.css"

/**
 * A season in the line of its circuit, under its year: the crest and the name of its champion, or an empty place while
 * it is on or next, or was called off. `small` is its size in the table of every year, `dim` steps it back behind the seasons of a team, and
 * `dated` names its year too, where no column does.
 */
export function CircuitSeason({
  season: { view, winner, status },
  year,
  holder,
  small,
  dim,
  dated,
}: {
  season: RowSeason
  year: number
  holder: boolean
  small?: boolean
  dim?: boolean
  dated?: boolean
}) {
  const { text, eventName, languageTag } = useStreamLocale()
  const { circuit, plan, tournament } = view.content
  const word = seasonInYear(eventName(tournament.name), eventName(circuit?.name || plan.circuit || ""), year)
  const name = dated ? [word, year].filter(Boolean).join(" ") : word
  const shared = {
    className: "tn-board-season",
    "data-small": small || undefined,
    "data-dim": dim || undefined,
  }
  if (!winner) {
    const over = isOver(status)
    return (
      <li {...shared} data-open="">
        <Link to={`/competitions/${view.id}`}>
          <span className="tn-board-slot" data-on={status === "ONGOING" || undefined} aria-hidden="true" />
          <span className="tn-board-words">
            <strong>
              {over
                ? status === "CANCELLED"
                  ? text("Đã hủy", "Cancelled")
                  : name || text("Đã kết thúc", "Ended")
                : status === "ONGOING"
                  ? text("Đang diễn ra", "On now")
                  : text("Sắp diễn ra", "Next")}
            </strong>
            {status === "ONGOING" || status === "CANCELLED"
              ? name && <small>{name}</small>
              : !over && (expectedMonthsText(tournament, languageTag) ?? <CompetitionClock entry={view} />)}
          </span>
        </Link>
      </li>
    )
  }
  return (
    <li {...shared} data-holder={holder || undefined}>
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
