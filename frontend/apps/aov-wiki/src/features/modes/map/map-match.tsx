import type { CSSProperties } from "react"
import { clock, momentAt, railAt, railTime, type MapLane, type TempoMoment } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { LaneRow } from "./map-parts"
import { CLOCK_SPEEDS, type ClockSpeed, type MatchClock } from "./use-match-clock"
import "./map-match.css"

/**
 * What each speed of the clock is for, named by its use with what one second of the reader's time covers, since a bare
 * "x10" says nothing to someone who has not met the clock before.
 */
const SPEED_NAMES: Record<ClockSpeed, { name: readonly [string, string]; hint: readonly [string, string] }> = {
  1: { name: ["Giờ thật", "Real time"], hint: ["Chạy cùng trận", "With your match"] },
  10: { name: ["Nhanh ×10", "Fast ×10"], hint: ["1 giây = 10 giây", "1 s = 10 s"] },
  60: { name: ["Tua ×60", "Skim ×60"], hint: ["1 giây = 1 phút", "1 s = 1 min"] },
}

/** Beside the board while no place is chosen: the match by its marks, each opening in its row, then the lanes. */
export function MapMatch({
  tempo,
  lanes,
  end,
  open,
  onOpen,
  matchClock,
  onLane,
}: {
  tempo: readonly TempoMoment[]
  lanes: readonly MapLane[]
  end: number
  /** The mark whose texts show and whose places the board points at. */
  open: TempoMoment | null
  onOpen: (moment: TempoMoment | null) => void
  matchClock: MatchClock
  onLane: (code: string) => void
}) {
  const text = useWikiText()
  return (
    <div className="wiki-map-match">
      {tempo.length > 0 && (
        <section aria-labelledby="wiki-map-match-title">
          <div className="wiki-map-match-head">
            <h2 id="wiki-map-match-title">{text("Diễn biến trận", "The match")}</h2>
            <Clock matchClock={matchClock} end={end} />
          </div>
          <Marks tempo={tempo} open={open} onOpen={onOpen} matchClock={matchClock} />
        </section>
      )}
      {lanes.length > 0 && (
        <section aria-labelledby="wiki-map-lanes-title">
          <h2 id="wiki-map-lanes-title">{text("Đường và vai trò", "Lanes and roles")}</h2>
          <LaneRow lanes={lanes} chosen={null} onPick={onLane} />
        </section>
      )}
    </div>
  )
}

/** The match clock in one row: run it, read it, change its speed; the line under it is the match, to drag along. */
function Clock({ matchClock, end }: { matchClock: MatchClock; end: number }) {
  const text = useWikiText()
  const { seconds, running, speed } = matchClock
  const next = CLOCK_SPEEDS[(CLOCK_SPEEDS.indexOf(speed) + 1) % CLOCK_SPEEDS.length]!
  const at = railAt(seconds, end)
  return (
    <>
      <div className="wiki-map-clock">
        <button
          type="button"
          className="wiki-map-clock-play"
          data-running={running || undefined}
          aria-label={running ? text("Dừng", "Pause") : text("Chạy đồng hồ", "Run the clock")}
          onClick={matchClock.toggle}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
            {running ? <path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z" /> : <path d="m8 5 11 7-11 7Z" />}
          </svg>
        </button>
        <output aria-label={text("Đồng hồ trận", "Match clock")} aria-live="off">
          {clock(seconds)}
        </output>
        <WikiTip title={text("Tốc độ chạy", "Clock speed")} line={text(...SPEED_NAMES[speed].hint)}>
          <button type="button" className="wiki-map-clock-speed" onClick={() => matchClock.setSpeed(next)}>
            <span className="sr-only">{text("Tốc độ chạy: ", "Clock speed: ")}</span>
            {text(...SPEED_NAMES[speed].name)}
          </button>
        </WikiTip>
      </div>
      <input
        className="wiki-map-clock-line"
        type="range"
        min={0}
        max={1000}
        step={1}
        value={Math.round(at * 1000)}
        style={{ "--at": at } as CSSProperties}
        aria-label={text("Thời điểm trận", "Match time")}
        aria-valuetext={clock(seconds)}
        onChange={(event) => matchClock.seek(Math.round(railTime(Number(event.target.value) / 1000, end)))}
      />
    </>
  )
}

function Marks({
  tempo,
  open,
  onOpen,
  matchClock,
}: Pick<Parameters<typeof MapMatch>[0], "tempo" | "open" | "onOpen" | "matchClock">) {
  const text = useWikiText()
  // Before the clock has run, no mark has come yet.
  const now = matchClock.seconds > 0 ? momentAt(tempo, matchClock.seconds) : null
  return (
    <ol className="wiki-map-marks">
      {tempo.map((moment) => {
        const isOpen = open?.seconds === moment.seconds
        const labels = moment.callouts.map((callout) => callout.label)
        return (
          <li key={moment.seconds}>
            <button
              type="button"
              aria-expanded={isOpen}
              data-now={now?.seconds === moment.seconds || undefined}
              onClick={() => {
                // A running clock follows the reader's own match, so reading another mark leaves it alone.
                if (!isOpen && !matchClock.running) matchClock.seek(moment.seconds)
                onOpen(isOpen ? null : moment)
              }}
            >
              <strong>{clock(moment.seconds)}</strong>
              <span>{labels.join(", ") || moment.phase || text("Mốc mới", "New mark")}</span>
            </button>
            {isOpen && (
              <div className="wiki-map-mark-text">
                {moment.phase && <p className="wiki-map-mark-phase">{moment.phase}</p>}
                {moment.steps.length > 0 ? (
                  <ol>
                    {moment.steps.map((step, index) => (
                      <li key={index}>
                        {step.split("\n").map((line, lineIndex) => (
                          <p key={lineIndex}>{line.replace(/^- /, "")}</p>
                        ))}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>{text("Không có ghi chú.", "No notes.")}</p>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
