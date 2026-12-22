import { useQuery } from "@tanstack/react-query"
import { kdaRatio } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { StreamIcon } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import "./player-brief.css"

/** Heroes shown: one row of them on a computer, two rows of three on a phone. */
const HEROES = 6

/**
 * A player's numbers at a glance: the games they sat in, how many were won, and the heroes they played most, each with
 * its own games and wins. `more` opens the whole of it. Nothing while no published game seats the player.
 */
export function PlayerBrief({ playerId, more }: { playerId: string; more: () => void }) {
  const { text, languageTag } = useStreamLocale()
  const statistics = useQuery(playerStatisticsQuery(playerId)).data
  if (!statistics?.total.games) return null
  const { total, heroes, competitions } = statistics
  const percent = (part: number, whole: number) =>
    (part / whole).toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 })
  const kda = kdaRatio(total)
  const figures = [
    { label: text("ván đã chơi", "games played"), value: total.games.toLocaleString(languageTag) },
    { label: text("tỉ lệ thắng", "win rate"), value: percent(total.wins, total.games) },
    { label: "KDA", value: kda?.toLocaleString(languageTag, { maximumFractionDigits: 1 }) },
    { label: text("tướng đã dùng", "heroes used"), value: heroes.length.toLocaleString(languageTag) },
    { label: text("giải có số liệu", "tournaments counted"), value: competitions.length.toLocaleString(languageTag) },
  ].filter((figure) => figure.value)
  return (
    <section aria-labelledby={`brief-${playerId}`}>
      <div className="tn-heading">
        <h2 id={`brief-${playerId}`}>{text("Thống kê thi đấu", "Match statistics")}</h2>
        <button type="button" onClick={more}>
          {text("Xem chi tiết", "See the details")}
          <StreamIcon name="arrow" size={15} />
        </button>
      </div>
      <div className="pb">
        <dl className="pb-figures">
          {figures.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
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
                  `thắng ${percent(hero.numbers.wins, hero.numbers.games)}`,
                  `${percent(hero.numbers.wins, hero.numbers.games)} won`,
                )}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
