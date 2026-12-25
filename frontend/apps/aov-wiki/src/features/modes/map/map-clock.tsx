import { clock } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { Named } from "./map-layer-model"
import { CLOCK_SPEEDS, type ClockSpeed, type MatchClock } from "./use-match-clock"
import "./map-clock.css"

/** What each speed of the clock means for a second of the reader's time. */
const SPEEDS: Record<ClockSpeed, Named> = {
  1: ["Chạy đúng giờ trận thật", "As fast as a real match"],
  5: ["1 giây ở đây là 5 giây trong trận", "1 second here is 5 seconds of the match"],
  60: ["1 giây ở đây là 1 phút trong trận", "1 second here is 1 minute of the match"],
}

/** Runs the match over the board: play or pause, the time the board shows, and how fast it goes. */
export function MapClock({ seconds, matchClock }: { seconds: number; matchClock: MatchClock }) {
  const text = useWikiText()
  const { running, speed } = matchClock
  const next = CLOCK_SPEEDS[(CLOCK_SPEEDS.indexOf(speed) + 1) % CLOCK_SPEEDS.length]!
  const play = running ? text("Dừng", "Pause") : text("Chạy trận", "Play the match")
  return (
    <div className="wiki-map-clock">
      <WikiTip title={play}>
        <button
          type="button"
          className="wiki-map-clock-play"
          data-running={running || undefined}
          aria-label={play}
          onClick={() => {
            if (!running) matchClock.seek(seconds)
            matchClock.toggle()
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            {running ? <path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z" /> : <path d="m8 5 11 7-11 7Z" />}
          </svg>
        </button>
      </WikiTip>
      <WikiTip
        title={text("Giờ trong trận", "Time of the match")}
        line={text("Phút và giây", "Minutes and seconds")}
        press
      >
        <output aria-label={text("Giờ trong trận", "Time of the match")} aria-live="off">
          {clock(seconds)}
        </output>
      </WikiTip>
      <WikiTip title={text(...SPEEDS[speed])}>
        <button type="button" className="wiki-map-clock-speed" onClick={() => matchClock.setSpeed(next)}>
          {text(`Tốc độ ×${speed}`, `Speed ×${speed}`)}
        </button>
      </WikiTip>
    </div>
  )
}
