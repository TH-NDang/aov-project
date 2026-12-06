import { Fragment } from "react"
import { Link } from "react-router"
import type { GameSide, PublishedGame } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { WatchLink } from "../../../components/watch-link"
import { clock, orderedParticipants, seriesSides, unbroken } from "../../../lib/tournament-model"
import { ReferenceArt } from "./reference-art"
import { VictoryMark } from "./victory-mark"
import "./game-card.css"

/** The five picks of one side in lane order, underlined in the colour of the side it played on. */
function PickStrip({ game, side, slot }: { game: PublishedGame; side: GameSide; slot: "a" | "b" }) {
  const { text } = useStreamLocale()
  const { winner } = game.content
  return (
    <span
      className="tn-picks"
      data-side={side.side}
      data-slot={slot}
      data-lost={(winner && winner !== side.side) || undefined}
    >
      <span className="sr-only">
        {side.side === "BLUE" ? text("Bên xanh:", "Blue side:") : text("Bên đỏ:", "Red side:")}
      </span>
      {orderedParticipants(side.participants).map((participant) => (
        <ReferenceArt key={participant.lane} catalog={game.catalog} kind="heroes" selection={participant.hero} />
      ))}
    </span>
  )
}

/**
 * One game of a match on a line: its number and length, both teams with the winner marked, and the five picks of
 * each. Teams keep the order of the series. The whole line opens the game. A `bare` line leaves the picks to a board
 * of the series that shows them. Where its list can play games, `play` says whether this one can: it then plays on the
 * page from a button before the line, which stays lit while the video shows the game (`on`).
 */
export function GameRow({
  game,
  bare = false,
  play = null,
  on = false,
}: {
  game: PublishedGame
  bare?: boolean
  play?: boolean | null
  on?: boolean
}) {
  const { text } = useStreamLocale()
  const { number, durationSeconds, winner, seriesId } = game.content
  return (
    <div className="tn-game-line" data-on={on || undefined}>
      {play ? (
        <WatchLink
          seriesId={seriesId}
          game={number}
          label={text(`Xem ván ${number}`, `Watch game ${number}`)}
          className="tn-game-play"
        >
          <StreamIcon name="play" size={16} />
        </WatchLink>
      ) : (
        play === false && <span className="tn-game-play" />
      )}
      <Link className="tn-game" data-bare={bare || undefined} to={`/games/${game.id}`}>
        <span className="tn-game-title">
          <b>{text(`Ván ${number}`, `Game ${number}`)}</b>
          <span>
            <span className="sr-only">{text("Thời lượng", "Duration")} </span>
            {durationSeconds ? clock(durationSeconds) : "–"}
          </span>
        </span>
        {seriesSides(game).map((side, index) => {
          const team = game.teams[side.teamId]
          const name = team?.shortName || team?.name || text("Đội", "Team")
          const slot = index === 0 ? "a" : "b"
          const won = winner === side.side
          return (
            <Fragment key={side.side}>
              <span
                className="tn-game-team"
                data-slot={slot}
                data-won={won || undefined}
                data-lost={(winner && !won) || undefined}
              >
                <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
                <span className="tn-game-name">
                  <strong title={team?.name}>{unbroken(name)}</strong>
                  {won && <VictoryMark className="tn-win" />}
                </span>
              </span>
              {!bare && <PickStrip game={game} side={side} slot={slot} />}
            </Fragment>
          )
        })}
        <StreamIcon name="chevronRight" size={16} />
      </Link>
    </div>
  )
}
