import { useMemo } from "react"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import {
  damageShareOf,
  heroTally,
  kdaRatio,
  perGame,
  playerLines,
  sortPlayers,
  type EndTally,
} from "../../../lib/end-stats"
import { gamesText } from "../../../lib/feed-words"
import type { FeedHero } from "../../../lib/game-feed"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-numbers.css"

/** Players listed under the figures; the rest are in the players part. */
const PLAYERS = 5

/** Figures of a tally with one decimal or none, written as the reader writes numbers; a dash where none is known. */
function useFigures() {
  const { languageTag } = useStreamLocale()
  return {
    tenths: (value: number | null) =>
      value == null ? "–" : value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    whole: (value: number | null) => (value == null ? "–" : Math.round(value).toLocaleString(languageTag)),
    percent: (value: number | null) =>
      value == null ? "–" : value.toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 }),
  }
}

/** Kills, deaths and assists per game, each with one decimal. */
function Score({ tally }: { tally: EndTally }) {
  const figures = useFigures()
  const each = (total: number) => figures.tenths(perGame(total, tally.scored))
  return (
    <>
      {each(tally.kills)}
      <i>/</i>
      {each(tally.deaths)}
      <i>/</i>
      {each(tally.assists)}
    </>
  )
}

/**
 * What the end screens of a hero's games add up to: kills, deaths and assists per game, the KDA, the damage dealt and
 * taken per game and the share of the team's damage, then the players who played it most with their own numbers.
 * Nothing shows while none of its games was read.
 */
export function HeroNumbers({ data, hero }: { data: StatsData; hero: FeedHero }) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  const games = data.feed.games
  const tally = useMemo(() => heroTally(games, hero.key), [games, hero.key])
  const players = useMemo(
    () =>
      sortPlayers(
        playerLines(games, (pick) => pick.hero.key === hero.key),
        "games",
        1,
      ).slice(0, PLAYERS),
    [games, hero.key],
  )
  if (!tally.scored && !tally.dealtGames && !tally.takenGames) return null
  const read = Math.max(tally.scored, tally.dealtGames, tally.takenGames)
  const say = (count: number) => gamesText(count, text, languageTag)
  const tiles = [
    {
      key: "score",
      name: text("K/D/A mỗi ván", "K/D/A per game"),
      value: <Score tally={tally} />,
      games: tally.scored,
    },
    { key: "kda", name: "KDA", value: figures.tenths(kdaRatio(tally)), games: tally.scored },
    {
      key: "dealt",
      name: text("Sát thương gây ra mỗi ván", "Damage dealt per game"),
      value: figures.whole(perGame(tally.damageDealt, tally.dealtGames)),
      games: tally.dealtGames,
    },
    {
      key: "taken",
      name: text("Sát thương nhận vào mỗi ván", "Damage taken per game"),
      value: figures.whole(perGame(tally.damageTaken, tally.takenGames)),
      games: tally.takenGames,
    },
    {
      key: "share",
      name: text("Phần sát thương của đội", "Share of team damage"),
      value: figures.percent(damageShareOf(tally)),
      games: tally.shared,
    },
  ].filter((tile) => tile.games > 0)
  return (
    <Section
      title={text("Số liệu cuối ván", "End of game numbers")}
      note={text(`${say(read)} có số liệu`, `${say(read)} with numbers`)}
    >
      <dl className="tn-hnum-tiles">
        {tiles.map((tile) => (
          <div key={tile.key}>
            <dt>{tile.name}</dt>
            <dd>{tile.value}</dd>
          </div>
        ))}
      </dl>
      {players.length > 0 && (
        <table className="tn-hnum-players" aria-label={text(`Ai chơi ${hero.name}`, `Who played ${hero.name}`)}>
          <thead>
            <tr>
              <th scope="col">{text("Tuyển thủ", "Player")}</th>
              <th scope="col">{text("Ván", "Games")}</th>
              <th scope="col">K/D/A</th>
              <th scope="col">{text("Gây ra", "Dealt")}</th>
            </tr>
          </thead>
          <tbody>
            {players.map(({ playerId, teamId, tally: own }) => {
              const nickname = data.view.content.players[playerId]?.nickname
              const team = teamId ? data.view.content.teams[teamId] : undefined
              return (
                <tr key={playerId}>
                  <th scope="row">
                    <span className="tn-hnum-who">
                      {team ? (
                        <StreamImage
                          src={team.logoUrl}
                          darkSrc={team.logoDarkUrl}
                          logo
                          name={team.shortName || team.name}
                        />
                      ) : (
                        <span />
                      )}
                      {nickname ? (
                        <EntityPageLink kind="PLAYER" id={playerId} name={nickname} />
                      ) : (
                        text("Chưa rõ tên", "Name not known")
                      )}
                    </span>
                  </th>
                  <td>{own.games.toLocaleString(languageTag)}</td>
                  <td>{own.scored ? <Score tally={own} /> : "–"}</td>
                  <td>{figures.whole(perGame(own.damageDealt, own.dealtGames))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Section>
  )
}
