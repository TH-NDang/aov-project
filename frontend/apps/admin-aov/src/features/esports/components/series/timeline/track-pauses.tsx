import type { Side } from "@aov/community-contracts"
import { Pause } from "lucide-react"
import { formatClock } from "@/lib/clock"
import type { RetimeTarget } from "../../../model/broadcast-timeline"
import { pauseSpans } from "../../../model/pauses"
import type { Playhead } from "../../../model/playhead"
import type { GameChapter } from "../../../model/series-vod"
import { usePlayheadValue } from "../../game/use-playhead"
import type { Pct } from "./track-spine"
import { keyOf, type Retime } from "./use-retime"

/**
 * Where the lanes are on the track: the top of the first, the spine under it, the height of all three, and how tall
 * one lane is.
 */
export type PauseRows = { top: number; spine: number; height: number; lane: number }

/**
 * A stretch of video the game stood still in: a shade over the lanes, its length on the spine in the colour of the
 * side whose team called it, where that is known, and a pause sign where it began in that team's lane, as the watch
 * room on Stream draws it.
 */
function Shade({
  from,
  to,
  rows,
  pct,
  open,
  side,
}: {
  from: number
  to: number
  rows: PauseRows
  pct: Pct
  open?: boolean
  side?: Side | null
}) {
  if (to <= from) return null
  return (
    <span
      className="esp-pause-zone"
      data-open={open || undefined}
      aria-hidden="true"
      style={{ left: pct(from), width: pct(to - from), top: rows.top, height: rows.height }}
    >
      <span className="esp-pause-zone-label" data-side={side ?? undefined} style={{ top: rows.spine }}>
        {formatClock(to - from)}
      </span>
      {side && (
        <span
          className="esp-pause-zone-team"
          data-side={side}
          style={{ top: side === "BLUE" ? rows.lane / 2 : rows.height - rows.lane / 2 }}
        >
          <Pause size={12} strokeWidth={3} />
        </span>
      )}
    </span>
  )
}

/** The pause the key began and the game has not come out of yet, as far as the video went. */
function OpenShade({
  from,
  side,
  playhead,
  rows,
  pct,
}: {
  from: number
  side: Side | null
  playhead: Playhead
  rows: PauseRows
  pct: Pct
}) {
  const to = usePlayheadValue(playhead, (second) => Math.max(from, Math.floor(second)))
  return <Shade from={from} to={to} rows={rows} pct={pct} side={side} open />
}

/**
 * The pauses of the games on the video. A dragged edge, of the pause or of the game start that carries it, moves its
 * shade along before it is written.
 */
export function TrackPauses({
  chapters,
  retime,
  pct,
  rows,
  open,
  openSide,
  playhead,
}: {
  chapters: GameChapter[]
  retime: Retime
  pct: Pct
  rows: PauseRows
  /** The video second the game on the desk stopped at by its key; null while it runs. */
  open: number | null
  /** The team picked as the one that called the open pause, before the second press writes it. */
  openSide: Side | null
  playhead: Playhead
}) {
  const shown = (target: RetimeTarget, second: number) => retime.shownAt(keyOf(target), second)
  return (
    <>
      {chapters.flatMap((chapter) => {
        const { gameId } = chapter
        const moved = shown({ kind: "gameStart", gameId }, chapter.start) - chapter.start
        return pauseSpans(chapter).map(({ pause, from, to }) => (
          <Shade
            key={`${gameId}-${pause.atSeconds}-${pause.durationSeconds}`}
            from={shown({ kind: "pauseStart", gameId, at: pause.atSeconds }, from) + moved}
            to={shown({ kind: "pauseEnd", gameId, at: pause.atSeconds }, to) + moved}
            rows={rows}
            pct={pct}
            side={pause.side}
          />
        ))
      })}
      {open !== null && <OpenShade from={open} side={openSide} playhead={playhead} rows={rows} pct={pct} />}
    </>
  )
}
