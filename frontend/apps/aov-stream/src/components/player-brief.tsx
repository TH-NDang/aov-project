import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { kdaRatio, perGame, speaksFor } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { ScorePerGame, useFigures } from "./score-per-game"
import { StreamIcon } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./player-brief.css"

/** Heroes shown: one row of them on a computer, two rows of three on a phone. */
const HEROES = 6

/**
 * A player's numbers at a glance: kills, deaths and assists first where end screens were read, then the games they sat
 * in, how many were won, and the heroes they played most, each with its own. A figure read in too few of the games is
 * left out. `more` opens the whole of it. Nothing
 * while no published game seats the player.
 */
export function PlayerBrief({ playerId, more }: { playerId: string; more: () => void }) {
  const { text, languageTag } = useStreamLocale()
  const { tenths, whole, percent } = useFigures()
  const statistics = useQuery(playerStatisticsQuery(playerId)).data
  if (!statistics?.total.games) return null
  const { total, heroes, competitions } = statistics
  const number = (value: number) => value.toLocaleString(languageTag)
  const over = (count: number) => {
    const read = gamesText(count, text, languageTag)
    return text(`Tính trên ${read} có số cuối ván`, `Over the ${read} with end of game numbers`)
  }
  const told = speaksFor(total.scored, total.games)
  const played: { label: string; value: ReactNode; tip?: string }[] = [
    { label: text("ván đã chơi", "games played"), value: number(total.games) },
    { label: text("tỉ lệ thắng", "win rate"), value: percent(total.wins / total.games) },
    { label: text("tướng đã dùng", "heroes used"), value: number(heroes.length) },
  ]
  const figures = told
    ? [
        {
          label: text("K/D/A mỗi ván", "K/D/A per game"),
          value: <ScorePerGame numbers={total} />,
          tip: over(total.scored),
        },
        { label: "KDA", value: tenths(kdaRatio(total)), tip: over(total.scored) },
        ...(speaksFor(total.dealtGames, total.games)
          ? [
              {
                label: text("sát thương / ván", "damage / game"),
                value: whole(perGame(total.damageDealt, total.dealtGames)),
                tip: over(total.dealtGames),
              },
            ]
          : []),
        ...played,
      ]
    : [...played, { label: text("giải có số liệu", "tournaments counted"), value: number(competitions.length) }]
  const read = gamesText(total.scored, text, languageTag)
  return (
    <section aria-labelledby={`brief-${playerId}`}>
      <div className="tn-heading">
        <h2 id={`brief-${playerId}`}>
          {text("Thống kê thi đấu", "Match statistics")}{" "}
          {told && total.scored < total.games && <small>{text(`K/D/A từ ${read}`, `K/D/A from ${read}`)}</small>}
        </h2>
        <button type="button" onClick={more}>
          {text("Xem chi tiết", "See the details")}
          <StreamIcon name="arrow" size={15} />
        </button>
      </div>
      <div className="pb" data-told={told || undefined}>
        <dl className="pb-figures">
          {figures.map(({ label, value, tip }) => (
            <Tip key={label} label={tip}>
              <div>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            </Tip>
          ))}
        </dl>
        <ol className="pb-heroes" aria-label={text("Tướng chơi nhiều nhất", "Most played heroes")}>
          {heroes.slice(0, HEROES).map((hero) => (
            <li key={hero.id ?? hero.name}>
              <StreamImage src={hero.iconUrl} name={hero.name} />
              <strong>{hero.name}</strong>
              <span>{gamesText(hero.numbers.games, text, languageTag)}</span>
              <span>
                {text(
                  `thắng ${percent(hero.numbers.wins / hero.numbers.games)}`,
                  `${percent(hero.numbers.wins / hero.numbers.games)} won`,
                )}
              </span>
              {speaksFor(hero.numbers.scored, hero.numbers.games) && (
                <Tip label={over(hero.numbers.scored)}>
                  <b>KDA {tenths(kdaRatio(hero.numbers))}</b>
                </Tip>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
