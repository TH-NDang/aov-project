import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { perGame, speaksFor } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { kdaRule, scoreParts } from "../lib/score-words"
import { peersText, type StandingFigure } from "../lib/standing"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { Kda, useFigures } from "./score-per-game"
import { StatLevel } from "./stat-level"
import { StreamIcon } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./player-brief.css"

/** Heroes shown: one row of them on a computer, two rows of three on a phone. */
const HEROES = 6

/** One figure; those that `lead` are written large. */
type Figure = {
  kind: "score" | "line" | "count"
  label: string
  value: ReactNode
  /** How it is worked out. */
  rule?: string
  tip?: string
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
  const told = speaksFor(total.scored, total.games)
  const damage = gamesText(total.dealtGames, text, languageTag)
  // On a phone a `score` or a `count` is a cell three to a line, and a `line` keeps its words beside its number.
  const counts: Figure[] = [
    { kind: "count", label: text("ván đã chơi", "games played"), value: number(total.games), lead: !told },
    { kind: "count", label: text("tỉ lệ thắng", "win rate"), value: percent(total.wins / total.games), lead: !told },
    { kind: "count", label: text("tướng đã dùng", "heroes used"), value: number(heroes.length) },
  ]
  const figures: Figure[] = told
    ? [
        ...scoreParts(total, text, languageTag).map(({ key, name, value, tip }): Figure => ({
          kind: "score",
          label: name,
          standing: key,
          lead: true,
          value,
          tip,
        })),
        {
          kind: "line",
          label: "KDA",
          standing: "kda",
          rule: kdaRule(text),
          value: <Kda numbers={total} />,
          lead: true,
        },
        ...(speaksFor(total.dealtGames, total.games)
          ? [
              {
                kind: "line" as const,
                label: text("sát thương / ván", "damage / game"),
                value: whole(perGame(total.damageDealt, total.dealtGames)),
                tip: text(`Tính trên ${damage} có số cuối ván`, `Over the ${damage} with end of game numbers`),
              },
            ]
          : []),
        ...counts,
      ]
    : [
        ...counts,
        { kind: "count", label: text("giải có số liệu", "tournaments counted"), value: number(competitions.length) },
      ]
  const read = gamesText(total.scored, text, languageTag)
  const note = [
    total.scored < total.games && text(`KDA từ ${read}`, `KDA from ${read}`),
    peers && text(`so với ${peersText(peers, text)}`, `set against ${peersText(peers, text)}`),
  ].filter(Boolean)
  return (
    <section aria-labelledby={`brief-${playerId}`}>
      <div className="tn-heading">
        <h2 id={`brief-${playerId}`}>
          {text("Thống kê thi đấu", "Match statistics")} {told && note.length > 0 && <small>{note.join(", ")}</small>}
        </h2>
        <button type="button" onClick={more}>
          {text("Xem chi tiết", "See the details")}
          <StreamIcon name="arrow" size={15} />
        </button>
      </div>
      <div className="pb" data-told={told || undefined}>
        <dl className="pb-figures">
          {figures.map(({ kind, label, rule, value, tip, lead, standing }) => (
            <Tip key={label} label={tip}>
              <div data-kind={kind} data-lead={lead || undefined}>
                <dt>
                  {label}
                  {rule && <small>{rule}</small>}
                </dt>
                <dd>{value}</dd>
                {standing && peers && (
                  <dd className="pb-level" data-level-row={kind === "line" || undefined}>
                    <StatLevel peers={peers} figure={standing} />
                  </dd>
                )}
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
