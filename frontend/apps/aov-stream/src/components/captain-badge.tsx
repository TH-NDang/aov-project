import { StreamMark } from "./stream-marks"
import "./captain-badge.css"

/** A lettered "C" after a captain's name, which says "Captain" when pointed at or tapped. */
export function CaptainBadge() {
  return <StreamMark kind="captain" className="hub-captain" />
}
