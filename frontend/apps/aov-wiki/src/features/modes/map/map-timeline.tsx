import type { CSSProperties } from "react"
import { clock, momentAt, railAt, railTime, type TempoMoment } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { CLOCK_SPEEDS, type ClockSpeed, type MatchClock } from "./use-match-clock"
import "./map-timeline.css"

/**
 * What each speed of the clock is for, named by its use with what one second of the reader's time covers, since a bare
 * "x10" says nothing to someone who has not met the clock before.
 */
const SPEED_NAMES: Record<ClockSpeed, { name: readonly [string, string]; hint: readonly [string, string] }> = {
  1: { name: ["Giờ thật", "Real time"], hint: ["Chạy cùng trận", "With your match"] },
  10: { name: ["Nhanh ×10", "Fast ×10"], hint: ["1 giây = 10 giây", "1 s = 10 s"] },
  60: { name: ["Tua ×60", "Skim ×60"], hint: ["1 giây = 1 phút", "1 s = 1 min"] },
}

/**
 * The match as one line under the board, as in the game: run it, read the time, drag along it, or press one of its
 * marks to light on the board what comes then. At its end is the switch for what has not come by the time shown.
 */
export function MapTimeline({
  tempo,
  end,
  open,
  onOpen,
  matchClock,
  everything,
  onEverything,
}: {
  tempo: readonly TempoMoment[]
  end: number
  /** The mark whose places the board points at. */
  open: TempoMoment | null
  onOpen: (moment: TempoMoment | null) => void
  matchClock: MatchClock
  /** Whether the board shows monsters and soldiers before their time too. */
  everything: boolean
  onEverything: (on: boolean) => void
}) {
  const text = useWikiText()
  const { seconds, running, speed } = matchClock
  const next = CLOCK_SPEEDS[(CLOCK_SPEEDS.indexOf(speed) + 1) % CLOCK_SPEEDS.length]!
  const at = railAt(seconds, end)
  // Before the clock has run, no mark has come yet.
  const now = seconds > 0 ? momentAt(tempo, seconds) : null
  return (
    <section className="wiki-map-timeline" aria-label={text("Diễn biến trận", "The match")}>
      <button
        type="button"
        className="wiki-map-timeline-play"
        data-running={running || undefined}
        aria-label={running ? text("Dừng", "Pause") : text("Chạy đồng hồ", "Run the clock")}
        onClick={matchClock.toggle}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
          {running ? <path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z" /> : <path d="m8 5 11 7-11 7Z" />}
        </svg>
      </button>
      <div className="wiki-map-timeline-clock">
        <output aria-label={text("Đồng hồ trận", "Match clock")} aria-live="off">
          {clock(seconds)}
        </output>
        <WikiTip title={text("Tốc độ chạy", "Clock speed")} line={text(...SPEED_NAMES[speed].hint)}>
          <button type="button" onClick={() => matchClock.setSpeed(next)}>
            <span className="sr-only">{text("Tốc độ chạy: ", "Clock speed: ")}</span>
            {text(...SPEED_NAMES[speed].name)}
          </button>
        </WikiTip>
      </div>
      <div className="wiki-map-timeline-rail" style={{ "--at": at } as CSSProperties}>
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={Math.round(at * 1000)}
          aria-label={text("Thời điểm trận", "Match time")}
          aria-valuetext={clock(seconds)}
          onChange={(event) => matchClock.seek(Math.round(railTime(Number(event.target.value) / 1000, end)))}
        />
        <ol>
          {tempo.map((moment) => {
            const isOpen = open?.seconds === moment.seconds
            return (
              <li key={moment.seconds} style={{ "--mark": railAt(moment.seconds, end) } as CSSProperties}>
                <button
                  type="button"
                  aria-pressed={isOpen}
                  data-now={now?.seconds === moment.seconds || undefined}
                  onClick={() => {
                    // A running clock follows the reader's own match, so reading another mark leaves it alone.
                    if (!isOpen && !running) matchClock.seek(moment.seconds)
                    onOpen(isOpen ? null : moment)
                  }}
                >
                  <strong>{clock(moment.seconds)}</strong>
                  {moment.phase && <span>{moment.phase}</span>}
                </button>
              </li>
            )
          })}
        </ol>
      </div>
      <WikiTip
        title={text("Hiện tất cả quái và lính", "Show every monster and minion")}
        line={text("Tắt đi thì chỉ hiện khi tới giờ ra", "Off, each shows once its time has come")}
      >
        <button
          type="button"
          role="switch"
          className="wiki-map-timeline-all"
          aria-checked={everything}
          onClick={() => onEverything(!everything)}
        >
          {text("Hiện tất cả", "Show all")}
          <i />
        </button>
      </WikiTip>
    </section>
  )
}

/** The game's words for a mark of the match. */
export function MomentText({ moment, onClose }: { moment: TempoMoment; onClose?: () => void }) {
  const text = useWikiText()
  const labels = moment.callouts.map((callout) => callout.label)
  return (
    <article className="wiki-map-moment" aria-labelledby="wiki-map-moment-title">
      <header>
        <h2 id="wiki-map-moment-title">
          <strong>{clock(moment.seconds)}</strong> {moment.phase ?? labels.join(", ")}
        </h2>
        {onClose && (
          <button type="button" aria-label={text("Đóng", "Close")} onClick={onClose}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </header>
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
    </article>
  )
}
