import type { CSSProperties } from "react"
import type { ScoreChance } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { favourite, scoreColumns } from "../../../lib/forecast-model"
import type { Teams } from "./forecast-bar"
import "./forecast-scores.css"

/**
 * How likely each final score is, from the clearest win of the first team to that of the second, the scores of the
 * likelier team in the accent. `ended` is the score the match came to, framed once it is over.
 */
export function ForecastScores({
  teams,
  scores,
  chance,
  ended,
}: {
  teams: Teams
  scores: ScoreChance[]
  chance: number
  ended?: { a: number; b: number }
}) {
  const { text } = useStreamLocale()
  const ahead = favourite(chance)
  const columns = scoreColumns(scores)
  return (
    <div className="tn-ends">
      <p className="tn-ends-label">{text("Tỷ số cuối trận", "Final score")}</p>
      <ol className="tn-ends-scores">
        {columns.map(({ a, b, winner, points, height }) => {
          const team = teams[winner === "a" ? 0 : 1]
          const share = points ? `${points}%` : "<1%"
          const real = ended?.a === a && ended.b === b
          const [most, least] = [Math.max(a, b), Math.min(a, b)]
          return (
            <Tip
              key={`${a}-${b}`}
              label={text(`${team.name} thắng ${most}–${least}`, `${team.name} win ${most}–${least}`)}
              line={
                real
                  ? text(`Máy cho ${share}. Trận đã kết thúc như vậy.`, `Given ${share}. The match ended so.`)
                  : share
              }
            >
              <li
                data-ahead={ahead === winner || undefined}
                data-real={real || undefined}
                style={{ "--height": height } as CSSProperties}
              >
                <span className="sr-only">{text(`${team.name} thắng`, `${team.name} win`)} </span>
                <b>{share}</b>
                <i aria-hidden="true" />
                <span>
                  {a}–{b}
                </span>
              </li>
            </Tip>
          )
        })}
      </ol>
      <p className="tn-ends-sides" aria-hidden="true">
        {teams.map((team) => (
          <span key={team.side}>{text(`${team.brief} thắng`, `${team.brief} win`)}</span>
        ))}
      </p>
    </div>
  )
}
