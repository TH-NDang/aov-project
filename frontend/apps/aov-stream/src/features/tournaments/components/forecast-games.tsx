import type { GameForecast } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { favourite, gameChance, sharePoints } from "../../../lib/forecast-model"
import { ShareBar, type Teams } from "./forecast-bar"
import "./forecast-games.css"

/** The games of a match already won, each with the chance it began at and whether the likelier team took it. */
export function ForecastGames({ teams, games }: { teams: Teams; games: GameForecast[] }) {
  const { text } = useStreamLocale()
  const drafts = games.some((game) => game.drafted != null)
  return (
    <div className="tn-calls">
      <p className="tn-calls-label">
        {drafts ? text("Từng ván, sau cấm chọn", "Each game, after its draft") : text("Từng ván", "Each game")}
        {drafts && <span>{text("Trước cấm chọn", "Before the draft")}</span>}
      </p>
      <ol>
        {games.map((game) => {
          const chance = gameChance(game)
          const shares = sharePoints(chance)
          const won = game.winnerId === teams[0].teamId ? "a" : "b"
          const ahead = favourite(chance)
          return (
            <li key={game.number}>
              <span className="tn-calls-number">{text(`Ván ${game.number}`, `Game ${game.number}`)}</span>
              <span className="tn-calls-share" data-ahead={ahead === "a" || undefined}>
                <span className="sr-only">{teams[0].name} </span>
                {shares[0]}%
              </span>
              <ShareBar chance={chance} before={game.drafted == null ? undefined : game.chance} />
              <span className="tn-calls-share" data-ahead={ahead === "b" || undefined}>
                <span className="sr-only">{teams[1].name} </span>
                {shares[1]}%
              </span>
              <span className="tn-calls-end" data-right={ahead === won || undefined}>
                <b>{text(`${teams[won === "a" ? 0 : 1].brief} thắng`, `${teams[won === "a" ? 0 : 1].brief} won`)}</b>
                {ahead && <em>{ahead === won ? text("Đoán đúng", "Right") : text("Đoán trật", "Wrong")}</em>}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
