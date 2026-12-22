import { useQuery } from "@tanstack/react-query"
import { perGame, speaksFor } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { countsTold, damageTold, scoreParts, winsTold, type Told } from "../lib/score-words"
import type { StandingFigure } from "../lib/standing"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { Explained, Kda, useFigures, WonShare } from "./score-per-game"
import { StatLevel } from "./stat-level"
import { StatNote } from "./stat-note"
import { StreamIcon } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import "./player-brief.css"

/** Heroes shown: one row of them on a computer, two rows of three on a phone. */
const HEROES = 6

/** One figure; those that `lead` are written large. */
type Figure = {
  kind: "score" | "line" | "count"
  label: string
  value: string
  /** How it is worked out, in a few signs. */
  rule?: string
  /** What it means and the counts it comes from. */
  told: Told | null
  lead?: boolean
  /** What it is set against the others of the lane by. */
  standing?: StandingFigure
}

/**
 * A player's numbers at a glance: kills, deaths and assists first where end screens were read, then the games they sat
 * in, how many were won, and the heroes they played most, each with its own. A figure read in too few of the games is
 * left out. `more` opens the whole of it. Nothing
 * while no published game seats the player.
 */
export function PlayerBrief({ playerId, more }: { playerId: string; more: () => void }) {
  const { text, languageTag } = useStreamLocale()
  const { whole, percent } = useFigures()
  const statistics = useQuery(playerStatisticsQuery(playerId)).data
  if (!statistics?.total.games) return null
  const { total, heroes, competitions, peers } = statistics
  const number = (value: number) => value.toLocaleString(languageTag)
  const scored = speaksFor(total.scored, total.games)
  const counted = countsTold(
    { games: total.games, heroes: heroes.length, competitions: competitions.length },
    text,
    languageTag,
  )
  // On a phone a `score` or a `count` is a cell three to a line, and a `line` keeps its words beside its number.
  const counts: Figure[] = [
    {
      kind: "count",
      label: text("ván đã chơi", "games played"),
      value: number(total.games),
      told: counted.games,
      lead: !scored,
    },
    {
      kind: "count",
      label: text("tỉ lệ thắng", "win rate"),
      value: percent(total.wins / total.games),
      told: winsTold(total, text, languageTag),
      lead: !scored,
    },
    {
      kind: "count",
      label: text("tướng đã dùng", "heroes used"),
      value: number(heroes.length),
      told: counted.heroes,
    },
  ]
  const figures: Figure[] = scored
    ? [
        ...scoreParts(total, text, languageTag).map(({ key, name, ...part }): Figure => ({
          ...part,
          kind: key === "kda" ? "line" : "score",
          label: name,
          standing: key,
          lead: true,
        })),
        ...(speaksFor(total.dealtGames, total.games)
          ? [
              {
                kind: "line" as const,
                label: text("sát thương / ván", "damage / game"),
                value: whole(perGame(total.damageDealt, total.dealtGames)),
                told: damageTold(total, "dealt", text, languageTag),
              },
            ]
          : []),
        ...counts,
      ]
    : [
        ...counts,
        {
          kind: "count",
          label: text("giải có số liệu", "tournaments counted"),
          value: number(competitions.length),
          told: counted.competitions,
        },
      ]
  return (
    <section aria-labelledby={`brief-${playerId}`}>
      <div className="tn-heading">
        <h2 id={`brief-${playerId}`}>
          {text("Thống kê thi đấu", "Match statistics")}{" "}
          {scored && <StatNote what="KDA" read={total.scored} games={total.games} peers={peers} />}
        </h2>
        <button type="button" onClick={more}>
          {text("Xem chi tiết", "See the details")}
          <StreamIcon name="arrow" size={15} />
        </button>
      </div>
      <div className="pb" data-told={scored || undefined}>
        <dl className="pb-figures">
          {figures.map(({ kind, label, rule, value, told, lead, standing }) => (
            <div key={label} data-kind={kind} data-lead={lead || undefined}>
              <dt>
                <Explained told={told} name>
                  {label}
                  {rule && <small>{rule}</small>}
                </Explained>
              </dt>
              <dd>
                <Explained told={told} focus>
                  {value}
                </Explained>
              </dd>
              {standing && peers && (
                <dd className="pb-level" data-level-row={kind === "line" || undefined}>
                  <StatLevel peers={peers} figure={standing} />
                </dd>
              )}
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
                <WonShare numbers={hero.numbers} />
              </span>
              {speaksFor(hero.numbers.scored, hero.numbers.games) && (
                <b>
                  <Kda numbers={hero.numbers} named />
                </b>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
