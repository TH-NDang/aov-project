import { Link } from "react-router"
import { FoldButton } from "../../../components/fold-button"
import { StreamImage } from "../../../components/stream-image"
import { TeamName } from "../../../components/team-name"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { gamesText } from "../../../lib/feed-words"
import type { HeroRecord } from "../../../lib/hero-model"
import { heroPlayers } from "../../../lib/hero-page-model"
import { statsHref } from "../../../lib/statistics-routes"
import { useFold } from "../../../lib/use-fold"
import { GameCells } from "./game-marks"
import type { StatsData } from "./stats-data"
import "./hero-players.css"

/** Players listed before the reader asks for all of them. */
const SHOWN = 6

/**
 * The players of a hero, a row each: their team, the bar of games won and lost on it and their MVPs. A row opens the
 * player's page with this hero's games open.
 */
export function HeroPlayers({ data, record }: { data: StatsData; record: HeroRecord }) {
  const { text, languageTag } = useStreamLocale()
  const rows = heroPlayers(record)
  const fold = useFold(rows, SHOWN, `hero-players:${record.hero.key}`)
  const most = Math.max(1, ...rows.map(({ games }) => games))
  const { players, teams } = data.view.content
  return (
    <>
      <ol className="tn-hero-players">
        {fold.rows.map((row) => {
          const team = row.teamId ? teams[row.teamId] : undefined
          const name = players[row.playerId]?.nickname ?? text("Tuyển thủ", "Player")
          const losses = row.games - row.wins
          const number = (value: number) => value.toLocaleString(languageTag)
          return (
            <li key={row.playerId}>
              <Link
                to={statsHref(data.view.id, {
                  player: row.playerId,
                  row: `hero-${record.hero.key}`,
                  scope: data.period?.key,
                })}
              >
                <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
                <span className="tn-hero-players-name">
                  <b>{name}</b>
                  <small>
                    <TeamName team={team} />
                  </small>
                </span>
              </Link>
              <GameCells
                wins={row.wins}
                losses={losses}
                unit={0}
                whole={most}
                height={18}
                told={{
                  won: text(
                    `Thắng ${gamesText(row.wins, text, languageTag)}`,
                    `Won ${gamesText(row.wins, text, languageTag)}`,
                  ),
                  lost: text(
                    `Thua ${gamesText(losses, text, languageTag)}`,
                    `Lost ${gamesText(losses, text, languageTag)}`,
                  ),
                }}
              />
              {row.mvps > 0 ? (
                <Tip label={text(`MVP ở ${number(row.mvps)} ván`, `MVP in ${number(row.mvps)} games`)}>
                  <span className="tn-hero-players-mvp" tabIndex={0}>
                    {number(row.mvps)} MVP
                  </span>
                </Tip>
              ) : (
                <span />
              )}
            </li>
          )
        })}
      </ol>
      <FoldButton fold={fold} more={text(`Xem cả ${rows.length} tuyển thủ`, `Show all ${rows.length} players`)} />
    </>
  )
}
