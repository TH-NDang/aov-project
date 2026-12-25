import { useMemo } from "react"
import { Abbr } from "../../../components/abbr"
import { EntityPageLink } from "../../../components/go-link"
import { DamagePerGame, Explained, Kda, KdaWord, ScorePerGame, useFigures } from "../../../components/score-per-game"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { damageShareOf, heroTally, playerLines, sortPlayers } from "../../../lib/end-stats"
import { gamesText } from "../../../lib/feed-words"
import type { FeedHero } from "../../../lib/game-feed"
import { damageShareTold } from "../../../lib/score-words"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-numbers.css"

/** Players listed under the figures; the rest are in the players part. */
const PLAYERS = 5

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
      name: text("Hạ gục / chết / hỗ trợ mỗi ván", "Kills / deaths / assists per game"),
      value: <ScorePerGame numbers={tally} />,
      games: tally.scored,
    },
    { key: "kda", name: <KdaWord />, value: <Kda numbers={tally} />, games: tally.scored },
    {
      key: "dealt",
      name: text("Sát thương gây ra mỗi ván", "Damage dealt per game"),
      value: <DamagePerGame numbers={tally} way="dealt" />,
      games: tally.dealtGames,
    },
    {
      key: "taken",
      name: text("Sát thương nhận vào mỗi ván", "Damage taken per game"),
      value: <DamagePerGame numbers={tally} way="taken" />,
      games: tally.takenGames,
    },
    {
      key: "share",
      name: text("Phần sát thương của đội", "Share of team damage"),
      value: (
        <Explained told={damageShareTold(tally, text, languageTag)}>{figures.percent(damageShareOf(tally))}</Explained>
      ),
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
              <th scope="col">
                <Abbr
                  short="K/D/A"
                  long={text("Hạ gục / Chết / Hỗ trợ mỗi ván", "Kills / Deaths / Assists per game")}
                />
              </th>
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
                  <td>
                    <ScorePerGame numbers={own} />
                  </td>
                  <td>
                    <DamagePerGame numbers={own} way="dealt" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Section>
  )
}
