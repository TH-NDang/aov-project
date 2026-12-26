import { useWikiText } from "../../../context/wiki-context"
import { LaneMark } from "@aov/ui/components/battle-map-glyph"
import { type MapLane, type TempoMoment } from "@aov/ui/lib/battle-map"
import { MatchTime } from "./map-time"
import "./map-parts.css"

/** The word for lane, before the name or after it. */
const LANE_WORD = /^Đường | Lane$/

/** A lane without the word for lane, which the row's heading already says. */
export const laneShort = (name: string) => {
  const word = name.replace(LANE_WORD, "")
  return word.charAt(0).toUpperCase() + word.slice(1)
}

/** The lanes and roles, one plate each under its mark. */
export function LaneRow({
  lanes,
  chosen,
  onPick,
}: {
  lanes: readonly MapLane[]
  chosen: string | null
  onPick: (code: string) => void
}) {
  const text = useWikiText()
  return (
    <div className="wiki-map-lanes" role="group" aria-label={text("Đường và vai trò", "Lanes and roles")}>
      {lanes.map((lane) => (
        <button type="button" key={lane.code} aria-pressed={lane.code === chosen} onClick={() => onPick(lane.code)}>
          <LaneMark lane={lane} size={20} />
          {laneShort(lane.name)}
        </button>
      ))}
    </div>
  )
}

/** The note that a mark of the timeline has come, laid over the map while the clock runs. */
export function MapReminder({
  moment,
  onOpen,
  onClose,
}: {
  moment: TempoMoment
  onOpen: () => void
  onClose: () => void
}) {
  const text = useWikiText()
  const labels = moment.callouts.map((callout) => callout.label)
  return (
    <div className="wiki-map-reminder" role="status">
      <button type="button" className="wiki-map-reminder-body" onClick={onOpen}>
        <strong>
          <MatchTime seconds={moment.seconds} />
        </strong>
        <span>{labels.length ? labels.join(", ") : text("Mốc mới", "New mark")}</span>
      </button>
      <button
        type="button"
        className="wiki-map-reminder-close"
        aria-label={text("Ẩn nhắc", "Hide reminder")}
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  )
}
