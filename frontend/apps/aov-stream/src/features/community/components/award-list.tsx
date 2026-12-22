import { Link } from "react-router"
import { useStreamLocale } from "../../../components/stream-locale"
import type { AwardKind } from "../model/award-kinds"
import "./award-list.css"

/** The individual awards of a page at a glance: each kind with how many times it was won, the finest kind first. */
export function AwardChips({ kinds }: { kinds: AwardKind[] }) {
  const { text, languageTag } = useStreamLocale()
  if (!kinds.length) return null
  return (
    <ul className="pf-award-chips" aria-label={text("Giải cá nhân", "Individual awards")}>
      {kinds.map(({ kind, name, count }) => (
        <li key={kind}>
          {text(...name)}
          {count > 1 && <b>×{count.toLocaleString(languageTag)}</b>}
        </li>
      ))}
    </ul>
  )
}

/** The individual awards by kind: under each, the competitions that gave it and which week, match or game it was for. */
export function AwardList({ kinds }: { kinds: AwardKind[] }) {
  const { text, languageTag } = useStreamLocale()
  return (
    <ul className="pf-awards">
      {kinds.map(({ kind, name, count, lines }) => (
        <li key={kind}>
          <h3>
            {text(...name)} <small>{text(`${count.toLocaleString(languageTag)} lần`, `${count}×`)}</small>
          </h3>
          <ul>
            {lines.map((line) => (
              <li key={line.key}>
                {line.competitionId ? (
                  <Link to={`/competitions/${line.competitionId}`}>{line.title}</Link>
                ) : (
                  <span>{line.title}</span>
                )}
                {line.times.length > 0 && (
                  <ul className="pf-award-times">
                    {line.times.map((time, at) => (
                      <li key={at}>{text(...time)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
