import { useMemo } from "react"
import type { GameSide } from "@aov/community-contracts"
import { BAN_FACE, BanSign } from "@aov/ui/components/draft-marks"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { arcanaStones, lineupRecord } from "../../../lib/build-view"
import { draftTurns } from "../../../lib/series-model"
import { LANES, present } from "../../../lib/tournament-model"
import { countsAt, teamsDown } from "../../../lib/watch-place"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import { ReferenceArt } from "./reference-art"
import { ResultMark } from "./result-mark"
import { seatKey } from "../../../lib/shared-moment"
import { WatchSeat, type SeatParts } from "./watch-seat"
import { WatchVersus } from "./watch-versus"
import "./watch-result.css"

type Turns = ReturnType<typeof draftTurns>

/** The side a team played a game on, with its bans and its seats. */
const sideOf = ({ game, sides }: Chapter, team: WatchTeam): GameSide | undefined =>
  game.content.sides.find(({ side }) => side === sides[team])

/**
 * A team and the side of the map it played, as a square of the side's colour that names it when pointed at or tapped;
 * once the game has a winner, VICTORY or DEFEAT says how it came out. The words of the side are left to the square:
 * beside a narrow video they would fit on one side and not the other.
 */
function Head({ match, chapter, team }: { match: WatchMatch; chapter: Chapter; team: WatchTeam }) {
  const { text } = useStreamLocale()
  const side = chapter.sides[team]
  const name = side && (side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side"))
  return (
    <div className="tn-room-head" data-side={side ?? undefined}>
      {name && (
        <Tip label={name}>
          <span className="tn-room-sign" role="img" aria-label={name} tabIndex={0} />
        </Tip>
      )}
      <p>
        <Tip label={match.teams[team].name} cut>
          <b>{shortName(match, team)}</b>
        </Tip>
      </p>
      {chapter.winner && <ResultMark won={chapter.winner === team} className="tn-room-result" />}
    </div>
  )
}

/**
 * The bans of a side behind one "no" sign, which says it for all of them, each over the turn of the draft it was made
 * at where the order is known; one nobody saw or made keeps its place, as does one still to come while the game is
 * being drafted. Pointed at, an empty place and a turn say what they are.
 */
function Bans({ chapter, side, name, turns }: { chapter: Chapter; side: GameSide; name: string; turns: Turns }) {
  const { text } = useStreamLocale()
  const unseen = text("Không cấm hoặc chưa rõ", "No ban, or not seen")
  const coming = text("Chưa tới lượt cấm", "Ban still to come")
  return (
    <span className="tn-room-ban-row">
      <BanSign size={13} />
      <ol className="tn-room-bans" aria-label={text(`${name} cấm`, `Bans of ${name}`)}>
        {side.bans.map((hero, index) => {
          const turn = turns.ban(side.side, index, hero)
          const ahead = !!chapter.game.drafting && !present(hero) && !turn
          const said = ahead ? coming : unseen
          return (
            <li key={index}>
              {present(hero) ? (
                <span className={`tn-room-ban ${BAN_FACE}`}>
                  <ReferenceArt catalog={chapter.game.catalog} kind="heroes" selection={hero} />
                </span>
              ) : (
                <Tip label={said}>
                  <span
                    className={`tn-room-ban ${BAN_FACE}`}
                    data-empty=""
                    data-ahead={ahead || undefined}
                    role="img"
                    aria-label={said}
                  >
                    <i aria-hidden="true" />
                  </span>
                </Tip>
              )}
              {turn && (
                <>
                  <Tip label={text(`Cấm ở lượt ${turn}`, `Banned at turn ${turn}`)}>
                    <small aria-hidden="true">{turn}</small>
                  </Tip>
                  <span className="sr-only">{text(`lượt ${turn}`, `turn ${turn}`)}</span>
                </>
              )}
            </li>
          )
        })}
      </ol>
    </span>
  )
}

/** What a team banned, in a row of its own; none where it banned nothing that is recorded. */
function Tally({ chapter, team, name, turns }: { chapter: Chapter; team: WatchTeam; name: string; turns: Turns }) {
  const side = sideOf(chapter, team)
  if (!side?.bans.length) return null
  return (
    <div className="tn-room-tally">
      <Bans chapter={chapter} side={side} name={name} turns={turns} />
    </div>
  )
}

/**
 * Who played each hero of a side, lane by lane, one row each, level with the other side's player of the same lane; a
 * lane nobody recorded keeps its row. The side on the right is `mirrored`.
 */
function Seats({
  chapter,
  team,
  turns,
  parts,
  mirrored,
  open,
  onSeen,
}: {
  chapter: Chapter
  team: WatchTeam
  turns: Turns
  parts: SeatParts
  mirrored: boolean
  open: string | undefined
  onSeen: () => void
}) {
  const side = sideOf(chapter, team)
  if (!side?.participants.length) return null
  return (
    <ol className="tn-room-seats">
      {LANES.map((lane) => {
        const seat = side.participants.find((item) => item.lane === lane)
        return (
          <li key={lane}>
            {seat ? (
              <WatchSeat
                game={chapter.game}
                side={side}
                seat={seat}
                turn={turns.pick(side.side, seat.hero)}
                parts={parts}
                mirrored={mirrored}
                open={!!open && seatKey({ side, seat }) === open}
                onSeen={onSeen}
              />
            ) : (
              <span className="tn-room-blank" />
            )}
          </li>
        )
      })}
    </ol>
  )
}

/**
 * A game beside its video, whatever the video shows of it: both teams face to face, the one on the blue side on the
 * left, each with the side of the map it played and what it banned; between them what each took over the whole game;
 * then their players lane by lane, the two of a lane on one row, with what each picked, brought and ended with. Where
 * the draft's order is known, each ban and each pick wears the turn it was made at. The time of the game is left to
 * the video. `open` names the player whose card stands open as the board comes in, until `onSeen` says it was closed.
 */
export function ResultBoard({
  match,
  chapter,
  open,
  onSeen,
}: {
  match: WatchMatch
  chapter: Chapter
  open: string | undefined
  onSeen: () => void
}) {
  const { game } = chapter
  const counts = useMemo(() => {
    const all = countsAt(chapter, Number.POSITIVE_INFINITY)
    return all.kinds.length ? all : null
  }, [chapter])
  const turns = useMemo(() => draftTurns(game), [game])
  const parts = useMemo(() => {
    const record = lineupRecord(game)
    const seats = game.content.sides.flatMap((side) => side.participants)
    const arcana = seats.some((seat) => arcanaStones(seat, game.catalog).length > 0)
    return { kit: record.spells + record.enchantments > 0 || arcana, arcana, items: record.items > 0 }
  }, [game])
  const order = teamsDown(chapter)
  const team = (key: WatchTeam, mirrored: boolean) => (
    <section className="tn-room-team" data-mirrored={mirrored || undefined} aria-label={shortName(match, key)}>
      <Head match={match} chapter={chapter} team={key} />
      <Tally chapter={chapter} team={key} name={shortName(match, key)} turns={turns} />
      <Seats chapter={chapter} team={key} turns={turns} parts={parts} mirrored={mirrored} open={open} onSeen={onSeen} />
    </section>
  )
  return (
    <div className="tn-room-board">
      {team(order[0], false)}
      {team(order[1], true)}
      {counts && <WatchVersus match={match} counts={counts} order={order} />}
    </div>
  )
}
