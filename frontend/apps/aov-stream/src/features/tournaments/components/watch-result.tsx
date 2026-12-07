import { useMemo } from "react"
import type { GameSide, PublishedGame, Selection } from "@aov/community-contracts"
import { BAN_FACE, BanSign } from "@aov/ui/components/draft-marks"
import { ObjectiveMark } from "../../../components/objective-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { arcanaStones, lineupRecord } from "../../../lib/build-view"
import { draftTurns } from "../../../lib/series-model"
import { clock, LANES, present, referenceName } from "../../../lib/tournament-model"
import { countsAt, teamsDown } from "../../../lib/watch-place"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { KIND_NAMES, shortName } from "../../../lib/watch-words"
import { ReferenceArt } from "./reference-art"
import { VictoryMark } from "./victory-mark"
import { WatchSeat, type SeatParts } from "./watch-seat"
import "./watch-result.css"

type Counts = ReturnType<typeof countsAt>
type Turns = ReturnType<typeof draftTurns>

/** The side a team played a game on, with its bans and its seats. */
const sideOf = ({ game, sides }: Chapter, team: WatchTeam): GameSide | undefined =>
  game.content.sides.find(({ side }) => side === sides[team])

/** The name of a hero a side banned; what nobody saw, or what was not banned at all, is said as such. */
function useBanName(game: PublishedGame) {
  const { text } = useStreamLocale()
  const unknown = text("Không cấm hoặc chưa rõ", "No ban, or not seen")
  return (hero?: Selection | null) => (present(hero) ? referenceName(game.catalog, "heroes", hero, unknown) : unknown)
}

/** A team and the side of the map it played; the team that won wears the word of the game's own banner. */
function Head({ match, chapter, team }: { match: WatchMatch; chapter: Chapter; team: WatchTeam }) {
  const { text } = useStreamLocale()
  const side = chapter.sides[team]
  const name = side && (side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side"))
  return (
    <div className="tn-room-head" data-side={side ?? undefined}>
      <p>
        <b title={match.teams[team].name}>{shortName(match, team)}</b>
        {name && <span>{name}</span>}
      </p>
      {chapter.winner === team && <VictoryMark className="tn-room-won" />}
    </div>
  )
}

/**
 * The bans of a side behind one "no" sign, which says it for all of them, each over the turn of the draft it was made
 * at where the order is known; one nobody saw or made keeps its place.
 */
function Bans({ chapter, side, name, turns }: { chapter: Chapter; side: GameSide; name: string; turns: Turns }) {
  const { text } = useStreamLocale()
  const banName = useBanName(chapter.game)
  return (
    <span className="tn-room-ban-row">
      <BanSign size={13} />
      <ol className="tn-room-bans" aria-label={text(`${name} cấm`, `Bans of ${name}`)}>
        {side.bans.map((hero, index) => {
          const turn = turns.ban(side.side, index, hero)
          return (
            <li key={index}>
              <span
                className={`tn-room-ban ${BAN_FACE}`}
                data-empty={!present(hero) || undefined}
                title={banName(hero)}
              >
                {present(hero) ? (
                  <ReferenceArt catalog={chapter.game.catalog} kind="heroes" selection={hero} />
                ) : (
                  <i aria-hidden="true" />
                )}
              </span>
              {turn && (
                <small title={text(`Cấm ở lượt ${turn}`, `Banned at turn ${turn}`)}>
                  <span className="sr-only">{text("lượt ", "turn ")}</span>
                  {turn}
                </small>
              )}
            </li>
          )
        })}
      </ol>
    </span>
  )
}

/** What a team took over the whole game; paler where the record stops before the game does. */
function Taken({ counts, team }: { counts: Counts; team: WatchTeam }) {
  const { text } = useStreamLocale()
  const behind =
    counts.upTo == null ? null : text(`Mới ghi tới ${clock(counts.upTo)}.`, `Recorded up to ${clock(counts.upTo)}.`)
  return (
    <span className="tn-room-counts" data-behind={behind != null || undefined}>
      {counts.kinds.map((kind) => {
        const count = counts[team][kind] ?? 0
        const name = text(...KIND_NAMES[kind])
        return (
          <span key={kind} title={behind ? `${name}. ${behind}` : name} data-none={count === 0 || undefined}>
            {kind === "KILL" || kind === "NOTE" ? (
              <StreamIcon name={kind === "KILL" ? "sword" : "flag"} size={17} />
            ) : (
              <ObjectiveMark objective={kind} size={17} />
            )}
            <span className="sr-only">{name}</span> {count}
          </span>
        )
      })}
    </span>
  )
}

/** What a team banned, and what it took, in a row of its own; none where neither is recorded. */
function Tally({
  chapter,
  team,
  name,
  counts,
  turns,
}: {
  chapter: Chapter
  team: WatchTeam
  name: string
  counts: Counts | null
  turns: Turns
}) {
  const side = sideOf(chapter, team)
  const banned = side?.bans.length ? side : null
  if (!banned && !counts) return null
  return (
    <div className="tn-room-tally">
      {banned && <Bans chapter={chapter} side={banned} name={name} turns={turns} />}
      {counts && <Taken counts={counts} team={team} />}
    </div>
  )
}

/** Who played each hero of a side, lane by lane, one row each; a lane nobody recorded keeps its row. */
function Seats({ chapter, team, turns, parts }: { chapter: Chapter; team: WatchTeam; turns: Turns; parts: SeatParts }) {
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
 * A game beside its video, whatever the video shows of it: both teams on the sides of the map they played, the blue one
 * on top, each with what it banned and what it took over the whole game, then its players lane by lane with what each
 * picked, brought and ended with. Where the draft's order is known, each ban and each pick wears the turn it was made
 * at. The time of the game is left to the video.
 */
export function ResultBoard({ match, chapter }: { match: WatchMatch; chapter: Chapter }) {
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
  const team = (key: WatchTeam) => (
    <section className="tn-room-team" aria-label={shortName(match, key)}>
      <Head match={match} chapter={chapter} team={key} />
      <Tally chapter={chapter} team={key} name={shortName(match, key)} counts={counts} turns={turns} />
      <Seats chapter={chapter} team={key} turns={turns} parts={parts} />
    </section>
  )
  const [top, bottom] = teamsDown(chapter)
  return (
    <div className="tn-room-board">
      {team(top)}
      {team(bottom)}
    </div>
  )
}
