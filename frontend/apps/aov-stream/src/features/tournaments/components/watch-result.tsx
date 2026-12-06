import { useMemo } from "react"
import type { GameSide, PublishedGame, Selection } from "@aov/community-contracts"
import { BAN_FACE, BanSign } from "@aov/ui/components/draft-marks"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { MvpBadge } from "../../../components/mvp-badge"
import { ObjectiveMark } from "../../../components/objective-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { laneName } from "../../../lib/feed-words"
import { clock, LANES, present, referenceName } from "../../../lib/tournament-model"
import { countsAt, teamsDown } from "../../../lib/watch-place"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { KIND_NAMES, shortName } from "../../../lib/watch-words"
import { isMvp, nicknameOf } from "./loadout-names"
import { ReferenceArt } from "./reference-art"
import { VictoryMark } from "./victory-mark"
import "./watch-result.css"

type Counts = ReturnType<typeof countsAt>

/** The side a team played a game on, with its bans and its seats. */
const sideOf = ({ game, sides }: Chapter, team: WatchTeam): GameSide | undefined =>
  game.content.sides.find(({ side }) => side === sides[team])

/** The names of the heroes of a game; what nobody recorded, or what was not banned at all, is said as such. */
function useHeroNames(game: PublishedGame) {
  const { text } = useStreamLocale()
  const name = (hero: Selection | null | undefined, unknown: string) =>
    present(hero) ? referenceName(game.catalog, "heroes", hero, unknown) : unknown
  return {
    pick: (hero?: Selection | null) => name(hero, text("Chưa rõ", "Unknown")),
    ban: (hero?: Selection | null) => name(hero, text("Không cấm hoặc chưa rõ", "No ban, or not seen")),
  }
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

/** The bans of a side behind one "no" sign, which says it for all of them; one nobody saw or made keeps its place. */
function Bans({ chapter, bans, name }: { chapter: Chapter; bans: Selection[]; name: string }) {
  const { text } = useStreamLocale()
  const heroes = useHeroNames(chapter.game)
  return (
    <span className="tn-room-ban-row">
      <BanSign size={13} />
      <ol className="tn-room-bans" aria-label={text(`${name} cấm`, `Bans of ${name}`)}>
        {bans.map((hero, index) => (
          <li key={index}>
            <span
              className={`tn-room-ban ${BAN_FACE}`}
              data-empty={!present(hero) || undefined}
              title={heroes.ban(hero)}
            >
              {present(hero) ? (
                <ReferenceArt catalog={chapter.game.catalog} kind="heroes" selection={hero} />
              ) : (
                <i aria-hidden="true" />
              )}
            </span>
          </li>
        ))}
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
}: {
  chapter: Chapter
  team: WatchTeam
  name: string
  counts: Counts | null
}) {
  const bans = sideOf(chapter, team)?.bans ?? []
  if (!bans.length && !counts) return null
  return (
    <div className="tn-room-tally">
      {bans.length > 0 && <Bans chapter={chapter} bans={bans} name={name} />}
      {counts && <Taken counts={counts} team={team} />}
    </div>
  )
}

/** Who played each hero of a side, lane by lane; the MVP of the game wears the plate across the foot of their hero. */
function Seats({ chapter, team, name, names }: { chapter: Chapter; team: WatchTeam; name: string; names: boolean }) {
  const { text } = useStreamLocale()
  const heroes = useHeroNames(chapter.game)
  const side = sideOf(chapter, team)
  return (
    <ul className="tn-room-seats" aria-label={name}>
      {LANES.map((lane) => {
        const seat = side?.participants.find((item) => item.lane === lane)
        const nickname = seat && nicknameOf(chapter.game, seat)
        return (
          <li key={lane}>
            <span className="tn-room-seat">
              <span className="tn-room-face">
                {seat ? (
                  <ReferenceArt catalog={chapter.game.catalog} kind="heroes" selection={seat.hero} />
                ) : (
                  <span className="tn-room-blank" />
                )}
                {seat && isMvp(chapter.game, seat) && (
                  <MvpBadge className="tn-room-mvp" label={text("MVP ván", "Game MVP")} />
                )}
              </span>
              {names && (
                <span data-hero={!nickname || undefined} title={nickname ?? undefined}>
                  {nickname ?? (seat && heroes.pick(seat.hero))}
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * How a game ended, whatever the video shows of it: both teams on the sides of the map they played, the blue one on
 * top, each with what it banned, what it took over the whole game and who played each hero lane by lane. The time
 * of the game is left to the video.
 */
export function ResultBoard({ match, chapter, names }: { match: WatchMatch; chapter: Chapter; names: boolean }) {
  const { text } = useStreamLocale()
  const counts = useMemo(() => {
    const all = countsAt(chapter, Number.POSITIVE_INFINITY)
    return all.kinds.length ? all : null
  }, [chapter])
  const [top, bottom] = teamsDown(chapter)
  const seated = chapter.game.content.sides.some(({ participants }) => participants.length > 0)
  const tally = (team: WatchTeam) => (
    <Tally chapter={chapter} team={team} name={shortName(match, team)} counts={counts} />
  )
  const seats = (team: WatchTeam) =>
    seated && <Seats chapter={chapter} team={team} name={shortName(match, team)} names={names} />
  return (
    <div className="tn-room-board">
      <Head match={match} chapter={chapter} team={top} />
      {tally(top)}
      {seats(top)}
      {seated && names && (
        <div className="tn-room-lanes" aria-hidden="true">
          {LANES.map((lane) => (
            <span key={lane} title={laneName(lane, text)}>
              <HeroLaneIcon lane={lane} size={14} />
            </span>
          ))}
        </div>
      )}
      {seats(bottom)}
      {tally(bottom)}
      <Head match={match} chapter={chapter} team={bottom} />
    </div>
  )
}
