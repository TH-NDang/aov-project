import type { ReactNode } from "react"
import { useWikiText } from "../../../context/wiki-context"
import { LaneMark } from "@aov/ui/components/battle-map-glyph"
import { clock, type MapLane, type TempoMoment } from "@aov/ui/lib/battle-map"
import "./map-parts.css"

/** The heading of a part of the page, with a gold line running out to the right. */
export function PartTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="wiki-map-part-title">
      {children}
    </h2>
  )
}

/** The switch that draws every area's outline and name on the board. */
export function AreasToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const text = useWikiText()
  return (
    <button type="button" className="wiki-map-areas-toggle" aria-pressed={on} onClick={() => onChange(!on)}>
      {text("Hiện khu vực", "Show areas")}
    </button>
  )
}

/** The lanes and roles as a row of plates. */
export function LaneChooser({
  lanes,
  chosen,
  onPick,
}: {
  lanes: MapLane[]
  chosen: string | null
  onPick: (code: string) => void
}) {
  const text = useWikiText()
  return (
    <div className="wiki-map-lanes" role="group" aria-label={text("Đường và vai trò", "Lanes and roles")}>
      {lanes.map((lane) => (
        <button
          type="button"
          key={lane.code}
          className="wiki-map-lane-choice"
          aria-pressed={lane.code === chosen}
          onClick={() => onPick(lane.code)}
        >
          <LaneMark lane={lane} size={18} />
          {lane.name}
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
        <strong>{clock(moment.seconds)}</strong>
        <span>{labels.length ? labels.join(", ") : (moment.phase ?? text("Mốc mới", "New mark"))}</span>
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
