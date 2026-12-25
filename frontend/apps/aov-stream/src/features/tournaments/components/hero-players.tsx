import { Link } from "react-router"
import { FoldButton } from "../../../components/fold-button"
import { StreamImage } from "../../../components/stream-image"
import { TeamName } from "../../../components/team-name"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import type { HeroRecord } from "../../../lib/hero-model"
import { heroPlayers } from "../../../lib/hero-page-model"
import { ENOUGH_FOR_SHARE, shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { useFold } from "../../../lib/use-fold"
import { FigureCell, FigureTable, wonTone } from "./figure-table"
import type { StatsData } from "./stats-data"
import "./hero-players.css"

/** Players listed before the reader asks for all of them. */
const SHOWN = 6

/**
 * The players of a hero, a line each: their team, their games on it, the share they won with the record under it, and
 * their MVPs. The name opens the player's page with this hero's games open; the figures open those games.
 */
export function HeroPlayers({ data, record }: { data: StatsData; record: HeroRecord }) {
  const { text, languageTag } = useStreamLocale()
  const rows = heroPlayers(record)
  const fold = useFold(rows, SHOWN, `hero-players:${record.hero.key}`)
  const { players, teams } = data.view.content
  const { hero } = record
  const scope = data.period?.key
  const number = (value: number) => value.toLocaleString(languageTag)
  return (
    <>
      <FigureTable
        label={text(`Tuyển thủ chơi ${hero.name}`, `Players of ${hero.name}`)}
        first={text("Tuyển thủ", "Player")}
        heads={[
          {
            key: "games",
            name: text("Số ván", "Games"),
            counts: text("Số ván chơi tướng này", "Games played with it"),
          },
          {
            key: "won",
            name: text("Tỷ lệ thắng", "Win rate"),
            counts: text("Thắng, trên số ván chơi tướng này", "Won, of the games played with it"),
          },
          { key: "mvp", name: "MVP", counts: text("Số ván là MVP với tướng này", "Games MVP with it") },
        ]}
      >
        {fold.rows.map((row) => {
          const team = row.teamId ? teams[row.teamId] : undefined
          const name = players[row.playerId]?.nickname ?? text("Tuyển thủ", "Player")
          const losses = row.games - row.wins
          const record = text(
            `thắng ${number(row.wins)}, thua ${number(losses)}`,
            `won ${number(row.wins)}, lost ${number(losses)}`,
          )
          const games = statsHref(data.view.id, { question: { pick: [hero], player: row.playerId }, scope })
          return (
            <tr key={row.playerId}>
              <th scope="row">
                <Link
                  className="tn-hero-players-who"
                  to={statsHref(data.view.id, { player: row.playerId, row: `hero-${hero.key}`, scope })}
                >
                  <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
                  <span>
                    <b>{name}</b>
                    <small>
                      <TeamName team={team} bare />
                    </small>
                  </span>
                </Link>
              </th>
              <FigureCell
                figure={{
                  main: number(row.games),
                  said: text(
                    `${name} chơi ${hero.name} ${gamesText(row.games, text, languageTag)}`,
                    `${name} played ${hero.name} in ${gamesText(row.games, text, languageTag)}`,
                  ),
                  to: games,
                }}
              />
              <FigureCell
                figure={{
                  main: row.games >= ENOUGH_FOR_SHARE ? shareText(row.wins, row.games) : "–",
                  under: record,
                  tone: row.games >= ENOUGH_FOR_SHARE ? wonTone(row.wins, losses) : undefined,
                  said: `${name}: ${record}`,
                  to: games,
                }}
              />
              <FigureCell
                figure={{
                  main: row.mvps ? number(row.mvps) : "–",
                  said: text(
                    `${name}: MVP ở ${gamesText(row.mvps, text, languageTag)}`,
                    `${name}: MVP in ${gamesText(row.mvps, text, languageTag)}`,
                  ),
                  to: row.mvps
                    ? statsHref(data.view.id, { question: { pick: [hero], player: row.playerId, mvp: true }, scope })
                    : null,
                }}
              />
            </tr>
          )
        })}
      </FigureTable>
      <FoldButton fold={fold} more={text(`Xem thêm ${fold.rest} tuyển thủ`, `Show ${fold.rest} more players`)} />
    </>
  )
}
