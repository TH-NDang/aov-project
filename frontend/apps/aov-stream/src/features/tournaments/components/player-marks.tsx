import type { ReactNode } from "react"
import { Link } from "react-router"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { PlayerHero } from "../../../lib/player-lines"
import { statsHref } from "../../../lib/statistics-routes"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import "./player-marks.css"

/** A team's logo on a small plate, its short name said where the logo fails. */
export function TeamLogo({ data, teamId }: { data: StatsData; teamId: string | null }) {
  const team = teamId ? data.view.content.teams[teamId] : undefined
  return (
    <span className="tn-mark-logo">
      {team && <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />}
    </span>
  )
}

/** A player's name, leading to their page over the statistics. */
export function PlayerLink({ data, playerId }: { data: StatsData; playerId: string }) {
  const { text } = useStreamLocale()
  const name = data.view.content.players[playerId]?.nickname || text("Chưa rõ tên", "Name not known")
  return <Link to={statsHref(data.view.id, { player: playerId, scope: data.period?.key })}>{name}</Link>
}

/** A player's name over a short line about them, such as their team; `large` for one who leads a list. */
export function PlayerName({
  data,
  playerId,
  large = false,
  children,
}: {
  data: StatsData
  playerId: string
  large?: boolean
  children: ReactNode
}) {
  return (
    <span className="tn-mark-name" data-large={large || undefined}>
      <PlayerLink data={data} playerId={playerId} />
      <small>{children}</small>
    </span>
  )
}

/** The heroes a player played most, each with its games in a corner; pointed at, the hero says its games and wins. */
export function Faces({ heroes, count }: { heroes: PlayerHero[]; count: number }) {
  const { text, languageTag } = useStreamLocale()
  const number = (value: number) => value.toLocaleString(languageTag)
  return (
    <span className="tn-mark-faces">
      {heroes.slice(0, count).map(({ hero, games, wins }) => (
        <Tip
          key={hero.key}
          label={hero.name}
          line={text(`${number(games)} ván, thắng ${number(wins)}`, `${number(games)} games, won ${number(wins)}`)}
        >
          <span className="tn-mark-face" tabIndex={0}>
            <HeroPortrait hero={hero} />
            <b>{number(games)}</b>
          </span>
        </Tip>
      ))}
    </span>
  )
}
