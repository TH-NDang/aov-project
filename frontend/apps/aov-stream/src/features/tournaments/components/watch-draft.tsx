import { useStreamLocale } from "../../../components/stream-locale"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { Board, SEATS, SideHead } from "./watch-board"

/** Empty places, one for each ban or pick a side has to make. */
function Blanks({ count, names }: { count: number; names?: boolean }) {
  return Array.from({ length: count }, (_, index) => (
    <li key={index}>
      {names === undefined ? (
        <span className="tn-room-blank" />
      ) : (
        <span className="tn-room-seat">
          <span className="tn-room-blank" />
          {names && <span />}
        </span>
      )}
    </li>
  ))
}

/**
 * The draft while the video shows it: each side with the places of its bans and picks, still empty. No turn of a draft
 * is timed in the video, so the board does not guess which one the video is at; the heroes stand in the line-ups once
 * the teams are locked.
 */
export function DraftBoard({ chapter, match, names }: { match: WatchMatch; chapter: Chapter; names: boolean }) {
  const { text } = useStreamLocale()
  const head = (team: WatchTeam) => {
    const bans = chapter.turns.filter((turn) => turn.team === team && turn.kind === "BAN").length
    return (
      <SideHead match={match} chapter={chapter} team={team}>
        {bans > 0 && (
          <ol className="tn-room-bans" aria-hidden="true">
            <Blanks count={bans} />
          </ol>
        )}
      </SideHead>
    )
  }
  const seats = () => (
    <ol className="tn-room-seats" aria-hidden="true">
      <Blanks count={SEATS} names={names} />
    </ol>
  )
  return (
    <Board
      heads={{ A: head("A"), B: head("B") }}
      seats={{ A: seats(), B: seats() }}
      axis={<p className="tn-room-turn">{text("đang cấm chọn", "drafting")}</p>}
    />
  )
}
