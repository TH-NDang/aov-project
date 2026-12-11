import type { CSSProperties } from "react"
import { useWikiText } from "../../../context/wiki-context"
import { clock, phases, railAt, railTime, type TempoMoment } from "@aov/ui/lib/battle-map"
import { CLOCK_SPEEDS, type ClockSpeed } from "./use-match-clock"
import "./map-tempo.css"

export interface ClockControls {
  seconds: number
  running: boolean
  speed: ClockSpeed
  setSpeed: (speed: ClockSpeed) => void
  seek: (seconds: number) => void
  toggle: () => void
  reset: () => void
}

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
 * The match timeline: a clock to run, the phases as a gold rail with a gem for each mark, and the switch that lets
 * the marks show themselves when the clock reaches them.
 */
export function TempoRail({
  tempo,
  end,
  chosen,
  onChoose,
  matchClock,
  autoShow,
  onAutoShow,
}: {
  tempo: readonly TempoMoment[]
  end: number
  chosen: TempoMoment | null
  onChoose: (moment: TempoMoment) => void
  matchClock: ClockControls
  autoShow: boolean
  onAutoShow: (on: boolean) => void
}) {
  const text = useWikiText()
  const at = (seconds: number) => `${railAt(seconds, end) * 100}%`

  return (
    <div className="wiki-map-tempo">
      <div className="wiki-map-clock">
        <button
          type="button"
          className="wiki-map-clock-play"
          aria-label={matchClock.running ? text("Dừng", "Pause") : text("Chạy đồng hồ", "Run the clock")}
          onClick={matchClock.toggle}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
            {matchClock.running ? <path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z" /> : <path d="m8 5 11 7-11 7Z" />}
          </svg>
        </button>
        <div className="wiki-map-clock-reading">
          <span id="wiki-map-clock-label" className="wiki-map-clock-label">
            {text("Đồng hồ trận", "Match clock")}
          </span>
          <output className="wiki-map-clock-time" aria-labelledby="wiki-map-clock-label" aria-live="off">
            {clock(matchClock.seconds)}
          </output>
        </div>
        <button
          type="button"
          className="wiki-map-clock-reset"
          aria-label={text("Về 0:00", "Back to 0:00")}
          title={text("Về 0:00", "Back to 0:00")}
          onClick={matchClock.reset}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
          </svg>
        </button>
      </div>

      <div className="wiki-map-speeds" role="group" aria-labelledby="wiki-map-speeds-label">
        <span id="wiki-map-speeds-label" className="wiki-map-speeds-label">
          {text("Tốc độ chạy", "Clock speed")}
        </span>
        <div className="wiki-map-speeds-row">
          {CLOCK_SPEEDS.map((speed) => (
            <button
              type="button"
              key={speed}
              aria-pressed={matchClock.speed === speed}
              onClick={() => matchClock.setSpeed(speed)}
            >
              <strong>{text(...SPEED_NAMES[speed].name)}</strong>
              <span>{text(...SPEED_NAMES[speed].hint)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="wiki-map-rail">
        <div className="wiki-map-rail-phases" aria-hidden="true">
          {phases(tempo, end).map((phase) => (
            <span
              key={phase.from}
              style={{ left: at(phase.from), width: `${(railAt(phase.to, end) - railAt(phase.from, end)) * 100}%` }}
              data-active={(matchClock.seconds >= phase.from && matchClock.seconds < phase.to) || undefined}
            >
              {phase.name}
            </span>
          ))}
        </div>
        <div className="wiki-map-rail-track">
          <span className="wiki-map-rail-done" style={{ width: at(matchClock.seconds) }} />
          {tempo.map((moment) => (
            <button
              type="button"
              key={moment.seconds}
              className="wiki-map-rail-mark"
              style={{ "--at": at(moment.seconds) } as CSSProperties}
              aria-pressed={chosen?.seconds === moment.seconds}
              data-passed={matchClock.seconds >= moment.seconds || undefined}
              aria-label={clock(moment.seconds)}
              onClick={() => {
                matchClock.seek(moment.seconds)
                onChoose(moment)
              }}
            >
              <span>{clock(moment.seconds)}</span>
            </button>
          ))}
          <input
            className="wiki-map-rail-scrub"
            type="range"
            min={0}
            max={1000}
            step={1}
            value={Math.round(railAt(matchClock.seconds, end) * 1000)}
            aria-label={text("Thời điểm trận", "Match time")}
            aria-valuetext={clock(matchClock.seconds)}
            onChange={(event) => matchClock.seek(Math.round(railTime(Number(event.target.value) / 1000, end)))}
          />
        </div>
      </div>

      <label className="wiki-map-auto">
        <input type="checkbox" checked={autoShow} onChange={(event) => onAutoShow(event.target.checked)} />
        <span>{text("Tự hiện khi tới giờ", "Show each mark when its time comes")}</span>
      </label>
    </div>
  )
}

/** What the game says happens at a mark: its time, its phase and its numbered texts. */
export function TempoMomentCard({ moment }: { moment: TempoMoment }) {
  const text = useWikiText()
  return (
    <article className="wiki-map-moment" aria-label={clock(moment.seconds)}>
      <header>
        <strong>{clock(moment.seconds)}</strong>
        {moment.phase && <span>{moment.phase}</span>}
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
        <p className="wiki-map-moment-empty">{text("Không có ghi chú.", "No notes.")}</p>
      )}
    </article>
  )
}
