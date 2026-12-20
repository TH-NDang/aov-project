import { Fragment } from "react"
import { Link } from "react-router"
import type { GameSide, PublishedGame } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { clock, orderedParticipants, present, seriesSides, unbroken } from "../../../lib/tournament-model"
import { MvpBadge } from "../../../components/mvp-badge"
import { mvpOf } from "../../../lib/crew-model"
import { ReferenceArt } from "./reference-art"
import { ResultMark } from "./result-mark"
import { Tip } from "../../../components/stream-tip"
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
      {orderedParticipants(side.participants).map((participant) =>
        game.drafting && !present(participant.hero) ? (
          <i key={participant.lane} className="tn-pick-open" />
        ) : (
          <ReferenceArt key={participant.lane} catalog={game.catalog} kind="heroes" selection={participant.hero} />
        ),
      )}
    </span>
  )
}

/**
 * One game of a match on a line: its number and length, both teams with the winner marked, and the five picks of
 * each. Teams keep the order of the series. The whole line opens the game. A `bare` line leaves the picks to a board
 * of the series that shows them. A game being drafted shows the picks made so far and has no page to open yet.
 */
export function GameRow({ game, bare = false }: { game: PublishedGame; bare?: boolean }) {
  const { text } = useStreamLocale()
  const { number, durationSeconds, winner } = game.content
  const mvp = mvpOf(game.content.mvpPlayerId, game.players)
  const parts = (
    <>
      <span className="tn-game-title">
        <b>{text(`Ván ${number}`, `Game ${number}`)}</b>
        {game.drafting ? (
          <span className="tn-game-drafting">{text("Đang cấm chọn", "Drafting")}</span>
        ) : (
          <span className="tn-game-length">
            <StreamIcon name="clock" size={13} />
            <span className="sr-only">{text("Thời lượng", "Duration")} </span>
            {durationSeconds ? clock(durationSeconds) : "–"}
          </span>
        )}
        {mvp && (
          <span className="tn-game-mvp">
            <MvpBadge label={text("MVP ván", "Game MVP")} className="tn-game-mvp-mark" compact inside />
            <span>{mvp.name}</span>
          </span>
        )}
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
                <Tip label={team?.name} cut>
                  <strong>{unbroken(name)}</strong>
                </Tip>
                {winner && <ResultMark won={won} className="tn-game-result" inside />}
              </span>
            </span>
            {!bare && <PickStrip game={game} side={side} slot={slot} />}
          </Fragment>
        )
      })}
    </>
  )
  return (
    <div className="tn-game-line" data-drafting={game.drafting || undefined}>
      {game.drafting ? (
        <div className="tn-game" data-bare={bare || undefined}>
          {parts}
        </div>
      ) : (
        <Link className="tn-game" data-bare={bare || undefined} to={`/games/${game.id}`}>
          {parts}
          <StreamIcon name="chevronRight" size={16} />
        </Link>
      )}
    </div>
  )
}
