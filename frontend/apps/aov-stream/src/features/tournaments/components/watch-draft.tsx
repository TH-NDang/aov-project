import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { useStreamLocale } from "../../../components/stream-locale"
import { laneName } from "../../../lib/feed-words"
import { LANES } from "../../../lib/tournament-model"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import { nicknameOf } from "./loadout-names"
import { BanRow, Board, SideHead, sideOf } from "./watch-board"

/** Empty places, one for each ban a side has to make. */
function Bans({ count }: { count: number }) {
  return (
    <BanRow>
      <ol className="tn-room-bans" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <li key={index}>
            <span className="tn-room-blank" />
          </li>
        ))}
      </ol>
    </BanRow>
  )
}

/** The five places of a side, lane by lane, each under the name of who plays it where the game names them. */
function Seats({
  match,
  chapter,
  team,
  names,
}: {
  match: WatchMatch
  chapter: Chapter
  team: WatchTeam
  names: boolean
}) {
  const { text } = useStreamLocale()
  const side = sideOf(chapter, team)
  return (
    <ul className="tn-room-seats" aria-label={shortName(match, team)}>
      {LANES.map((lane) => {
        const seat = side?.participants.find((item) => item.lane === lane)
        const nickname = seat ? nicknameOf(chapter.game, seat) : null
        return (
          <li key={lane}>
            <span className="tn-room-seat">
              <span className="tn-room-blank">
                <HeroLaneIcon lane={lane} size={20} />
                {!names && <span className="sr-only">{`${laneName(lane, text)}: ${nickname ?? ""}`}</span>}
              </span>
              {names && (
                <span title={nickname ?? undefined}>
                  <span className="sr-only">{laneName(lane, text)}: </span>
                  {nickname}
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
 * The draft while the video shows it: each side with the places of its bans and its five lanes, still empty, under the
 * players that will fill them. No turn of a draft is timed in the video, so the board does not guess which one the
 * video is at; the heroes stand in the line-ups once the teams are locked.
 */
export function DraftBoard({ chapter, match, names }: { match: WatchMatch; chapter: Chapter; names: boolean }) {
  const { text } = useStreamLocale()
  const head = (team: WatchTeam) => {
    const bans = chapter.turns.filter((turn) => turn.team === team && turn.kind === "BAN").length
    return (
      <SideHead match={match} chapter={chapter} team={team}>
        {bans > 0 && <Bans count={bans} />}
      </SideHead>
    )
  }
  const seats = (team: WatchTeam) => <Seats match={match} chapter={chapter} team={team} names={names} />
  return (
    <Board
      heads={{ A: head("A"), B: head("B") }}
      seats={{ A: seats("A"), B: seats("B") }}
      axis={<p className="tn-room-turn">{text("đang cấm chọn", "drafting")}</p>}
    />
  )
}
