import { Fragment } from "react"
import type { DraftTurn, PublishedGame, Side } from "@aov/community-contracts"
import { BAN_FACE } from "@aov/ui/components/draft-marks"
import { useStreamLocale } from "../../../components/stream-locale"
import { draftPhases } from "../../../lib/series-model"
import { present, referenceName, seriesSides } from "../../../lib/tournament-model"
import { ReferenceArt } from "./reference-art"
import "./draft-order.css"

const PHASES = {
  BAN: ["Cấm", "Bans"],
  PICK: ["Chọn", "Picks"],
} as const

/** The hero of a turn, taken by the team called `name`. */
function Turn({ game, turn, name }: { game: PublishedGame; turn: DraftTurn; name: string }) {
  const { text } = useStreamLocale()
  const ban = turn.kind === "BAN"
  const hero = referenceName(game.catalog, "heroes", turn.hero, text("không cấm hoặc chưa rõ", "no ban, or not seen"))
  return (
    <span className="tn-order-turn" title={`${name}: ${hero}`}>
      {present(turn.hero) ? (
        <ReferenceArt catalog={game.catalog} kind="heroes" selection={turn.hero} className={ban ? BAN_FACE : ""} />
      ) : (
        <span
          className={ban ? `tn-order-open ${BAN_FACE}` : "tn-order-open"}
          data-empty={ban || undefined}
          aria-hidden="true"
        />
      )}
      <span className="sr-only">
        {name}: {hero}
      </span>
    </span>
  )
}

/**
 * How the draft went, turn by turn: each turn stands on the line of the team that took it, so the order reads from
 * left to right. Nothing shows while the order is not recorded.
 */
export function DraftOrder({ game }: { game: PublishedGame }) {
  const { text } = useStreamLocale()
  const phases = draftPhases(game)
  const sides = seriesSides(game)
  if (!phases.length || sides.length < 2) return null
  const rounds = { BAN: 0, PICK: 0 }
  const lineOf = (side: Side) => sides.findIndex((item) => item.side === side) + 2
  // The teams stand at the head of each line; on a phone the second half of the draft takes a line of its own.
  const teams = (second: boolean) => (
    <div className="tn-order-teams" data-second={second || undefined} aria-hidden="true">
      {sides.map((side) => (
        <span key={side.side} data-side={side.side}>
          {game.teams[side.teamId]?.shortName || game.teams[side.teamId]?.name}
        </span>
      ))}
    </div>
  )
  return (
    <section className="tn-block" aria-labelledby="game-draft">
      <div className="tn-heading">
        <h2 id="game-draft">{text("Thứ tự cấm chọn", "Draft order")}</h2>
      </div>
      <div className="tn-order" tabIndex={0} role="group" aria-labelledby="game-draft">
        {teams(false)}
        {phases.map(({ kind, turns }, index) => {
          rounds[kind] += 1
          return (
            <Fragment key={turns[0]!.order}>
              {index === 2 && teams(true)}
              <div className="tn-order-phase" data-kind={kind} data-half={index >= 2 ? "second" : "first"}>
                <h3>
                  {text(PHASES[kind][0], PHASES[kind][1])} {rounds[kind]}
                </h3>
                <ol>
                  {turns.map((turn, index) => {
                    const team = sides.find((side) => side.side === turn.side)
                    const name = team && (game.teams[team.teamId]?.shortName || game.teams[team.teamId]?.name)
                    return (
                      <li key={turn.order} style={{ gridColumn: index + 1, gridRow: lineOf(turn.side) - 1 }}>
                        <Turn game={game} turn={turn} name={name || ""} />
                      </li>
                    )
                  })}
                </ol>
              </div>
            </Fragment>
          )
        })}
      </div>
    </section>
  )
}
