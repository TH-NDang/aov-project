import { clock } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { CLOCK_SPEEDS, type MatchClock } from "./use-match-clock"
import "./map-clock.css"

export function PlayMark({ running = false }: { running?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      {running ? <path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z" /> : <path d="m8 5 11 7-11 7Z" />}
    </svg>
  )
}

/** Runs the match over the board: play or pause, the time the board shows, and under them how fast it goes. */
export function MapClock({ seconds, matchClock }: { seconds: number; matchClock: MatchClock }) {
  const text = useWikiText()
  const { running } = matchClock
  const play = running ? text("Dừng", "Pause") : text("Chạy trận", "Play the match")
  return (
    <div className="wiki-map-clock">
      <WikiTip
        title={play}
        line={!running && text("Lính ra đường, gặp nhau và đánh trụ", "Minions set out, meet and hit the towers")}
      >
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
          <PlayMark running={running} />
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
      <Speed matchClock={matchClock} />
    </div>
  )
}

/** How fast the match goes, a step slower or faster with every press and never round from the fastest to the slowest. */
function Speed({ matchClock: { speed, setSpeed } }: { matchClock: MatchClock }) {
  const text = useWikiText()
  const at = CLOCK_SPEEDS.indexOf(speed)
  const steps = [
    { by: -1, name: text("Chậm lại", "Slower"), sign: "M6 12h12" },
    { by: 1, name: text("Nhanh hơn", "Faster"), sign: "M6 12h12M12 6v12" },
  ]
  const [slower, faster] = steps.map(({ by, name, sign }) => {
    const next = CLOCK_SPEEDS[at + by]
    return (
      <WikiTip key={by} title={name}>
        <button type="button" aria-label={name} disabled={!next} onClick={() => next && setSpeed(next)}>
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d={sign} strokeLinecap="round" />
          </svg>
        </button>
      </WikiTip>
    )
  })
  return (
    <div className="wiki-map-clock-speed" role="group" aria-label={text("Tốc độ", "Speed")}>
      {slower}
      <WikiTip
        title={text(`Tốc độ ×${speed}`, `Speed ×${speed}`)}
        line={
          speed === 1
            ? text("Chạy đúng giờ trận thật", "As fast as a real match")
            : text(`1 giây ở đây là ${speed} giây trong trận`, `1 second here is ${speed} seconds of the match`)
        }
        press
      >
        <output>×{speed}</output>
      </WikiTip>
      {faster}
    </div>
  )
}
