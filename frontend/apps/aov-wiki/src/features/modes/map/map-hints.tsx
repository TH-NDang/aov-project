import { useEffect, useState, type ReactNode } from "react"
import { useWikiText } from "../../../context/wiki-context"
import { PlayMark } from "./map-clock"
import { SwordMark } from "./map-soldiers"
import { BrokenTowerMark } from "./map-tower"
import "./map-hints.css"

type Hint = { name: string; mark: ReactNode; says: readonly [string, string] }

/** What nobody would guess of a map that lies still: that it runs, and what a press on it does. */
const HINTS: Hint[] = [
  { name: "play", mark: <PlayMark />, says: ["Chạy trận để lính đi", "Play to send the minions out"] },
  { name: "kill", mark: <SwordMark />, says: ["Bấm lính để hạ", "Press a minion to kill it"] },
  { name: "break", mark: <BrokenTowerMark size={18} />, says: ["Bấm trụ để phá", "Press a tower to break it"] },
]

/** Under the line of the match before it has run: what can be done with the map, each thing with the mark it has there. */
export function MapHints() {
  const text = useWikiText()
  return (
    <ul className="wiki-map-hints">
      {HINTS.map(({ name, mark, says }) => (
        <li key={name}>
          <i aria-hidden="true">{mark}</i>
          {text(...says)}
        </li>
      ))}
    </ul>
  )
}

/** How long the note stays, in milliseconds. */
const STAYS = 9000
/** Whether this visit has had the note; once is enough. */
let had = false

/** Over the foot of the board when the first soldiers walk: what a press on them and on a tower does. */
export function WalkingNote() {
  const text = useWikiText()
  const [shown, setShown] = useState(() => !had)
  useEffect(() => {
    had = true
    const timer = window.setTimeout(() => setShown(false), STAYS)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    shown && (
      <p className="wiki-map-walking" role="status">
        <SwordMark />
        {text("Bấm lính để hạ, bấm trụ để phá", "Press a minion to kill it, a tower to break it")}
      </p>
    )
  )
}
