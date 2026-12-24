import { useQuery } from "@tanstack/react-query"
import type { MatchForecastAnswer } from "@aov/community-contracts"
import { HeadingHelp } from "../../../components/heading-help"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { forecastRight, nextGame, sharePoints, toldRecord, wonGames } from "../../../lib/forecast-model"
import { matchSides } from "../../../lib/match-schedule"
import { matchForecastQuery } from "../../../lib/tournament-api"
import { ChanceBar } from "./forecast-bar"
import { ForecastCertainty } from "./forecast-certainty"
import { ForecastDraft } from "./forecast-draft"
import { ForecastFactors } from "./forecast-factors"
import { ForecastGames } from "./forecast-games"
import { ForecastScores } from "./forecast-scores"
import type { Match } from "./use-match"
import "./match-forecast.css"

/** How the forecast comes about, and how far to trust it. */
function useHelp({ recent }: MatchForecastAnswer) {
  const { text } = useStreamLocale()
  const often = recent.total ? Math.round((recent.right / recent.total) * 100) : null
  return [
    text(
      "Máy chỉ xem các ván đã đấu trước trận này: thành tích của hai đội, phong độ tháng gần đây và kinh nghiệm của tuyển thủ. Cấm chọn xong, máy tính thêm 10 tướng: thắng nhiều hay ít, đang được các đội tranh nhau hay không.",
      "Made only from the games played before this match: the results of both teams, their form of the last month and the experience of their players. Once the draft is done, the 10 heroes count too: how much they win, and how much teams want them now.",
    ),
    often != null &&
      text(
        `Một năm qua máy chọn đúng đội thắng ${often}% trong ${recent.total} trận.`,
        `In the last year it named the winner of ${often}% of ${recent.total} matches.`,
      ),
    text("Số để tham khảo, không dùng để cá cược.", "For interest only, not for betting."),
  ]
    .filter(Boolean)
    .join(" ")
}

/** How often forecasts were right, beside the heading. */
function Record({ record, recent }: MatchForecastAnswer) {
  const { text } = useStreamLocale()
  const told = toldRecord(record, recent)
  if (!told) return null
  return (
    <p className="tn-forecast-record">
      {told.own
        ? text(`Đúng ${told.right}/${told.total} trận giải này`, `Right in ${told.right} of ${told.total} matches here`)
        : text(
            `Đúng ${told.right}/${told.total} trận trong năm qua`,
            `Right in ${told.right} of ${told.total} matches last year`,
          )}
    </p>
  )
}

function Forecast({ match, answer }: { match: Match; answer: MatchForecastAnswer }) {
  const { text, languageTag } = useStreamLocale()
  const help = useHelp(answer)
  const forecast = answer.forecast!
  const teams = matchSides(match.entry!, languageTag)
  const game = nextGame(forecast)
  const won = wonGames(forecast)
  const right = forecastRight(forecast)
  const now = forecast.now ?? forecast.before
  const moved = sharePoints(now.chance)[0] !== sharePoints(forecast.before.chance)[0]
  const score = { a: teams[0].score ?? NaN, b: teams[1].score ?? NaN }
  const few = teams[forecast.gamesA <= forecast.gamesB ? 0 : 1]
  // Before the first draft the chance of the first game says nothing that of the match does not.
  const shown = game && (won.length > 0 || game.drafted != null) ? game : null
  return (
    <section className="tn-block" aria-labelledby="match-forecast">
      <div className="tn-heading">
        <h2 id="match-forecast">
          {text("Máy dự đoán", "Forecast")}
          <HeadingHelp>{help}</HeadingHelp>
        </h2>
        <Record {...answer} />
      </div>
      <div className="tn-forecast">
        <div className="tn-forecast-match">
          <ChanceBar teams={teams} chance={now.chance} size="head" />
          <p className="tn-forecast-notes">
            <ForecastCertainty chance={now.chance} levels={answer.certainties} playing={!!forecast.now} />
            {right != null && (
              <strong data-right={right || undefined}>
                {right ? text("Đoán đúng đội thắng", "Named the winner") : text("Đoán trật", "Missed the winner")}
              </strong>
            )}
            {right != null && <span>{text("Cơ hội trước trận", "Chances before the match")}</span>}
            {right == null && moved && (
              <span>
                {text("Trước trận", "Before the match")} {sharePoints(forecast.before.chance).join("% – ")}%
              </span>
            )}
            {right == null && !shown && (
              <span>{text("Máy tính lại sau cấm chọn từng ván", "Worked out again after the draft of each game")}</span>
            )}
            {forecast.fewGames && (
              <Tip
                label={text("Ít dữ liệu", "Little data")}
                line={text(
                  `${few.name} mới có ${Math.min(forecast.gamesA, forecast.gamesB)} ván trước trận này, nên dễ lệch.`,
                  `${few.name} had only ${Math.min(forecast.gamesA, forecast.gamesB)} games before this match, so it may be off.`,
                )}
              >
                <em tabIndex={0}>{text("Ít dữ liệu", "Little data")}</em>
              </Tip>
            )}
          </p>
          <ForecastFactors teams={teams} factors={forecast.factors} />
        </div>
        <ForecastScores
          teams={teams}
          scores={now.scores}
          chance={now.chance}
          ended={right == null ? undefined : score}
        />
        {shown && (
          <ForecastDraft teams={teams} game={shown} played={match.list.find((played) => played.id === shown.id)} />
        )}
        {won.length > 0 && <ForecastGames teams={teams} games={won} />}
      </div>
    </section>
  )
}

/**
 * What to expect of the match, from the games before it: the chance of both teams and of each final score, the game it is
 * in with its draft, and the games already won. After the match, what was expected and what came of it. Nothing stands
 * here for a match nobody can tell about, such as one with a team never seen before.
 */
export function MatchForecast({ match }: { match: Match }) {
  const { languageTag } = useStreamLocale()
  const { entry, games, list, linkedSeriesId } = match
  const teams = entry && matchSides(entry, languageTag)
  // Its games say when to ask again: a draft that ends or a game that is won is published anew.
  const published = list.map((game) => `${game.id}@${game.publishedAt}`).join(",")
  const query = useQuery({
    ...matchForecastQuery(entry?.competition.id ?? "", entry?.match.key ?? "", published),
    enabled: !!teams?.every((team) => team.known) && !(linkedSeriesId && games.isPending),
  })
  // The answer kept while another is on its way may be that of the match the reader came from.
  const forecast = query.data?.forecast
  if (!forecast || forecast.key !== entry?.match.key || forecast.teamAId !== teams?.[0].teamId) return null
  return <Forecast match={match} answer={query.data!} />
}
