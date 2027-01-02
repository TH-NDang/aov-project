import { StreamIcon } from "../../../components/stream-icon"
import "./collection-tick.css"

/** The ring at the end of a row that is chosen or not; the row itself says so to screen readers. */
export function CollectionTick({ on }: { on: boolean }) {
  return (
    <span className="cl-tick" data-on={on || undefined} aria-hidden="true">
      {on && <StreamIcon name="check" size={14} />}
    </span>
  )
}
