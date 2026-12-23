import type { ReactNode } from "react"
import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import { OUTDATED_NAME } from "./outdated-videos"
import "./outdated-mark.css"

/** Says that a video shows a hero as it was before its abilities changed. */
export function OutdatedMark() {
  const text = useWikiText()
  return (
    <span className="wiki-outdated">
      <WikiIcon name="clock" size={12} />
      {text(...OUTDATED_NAME)}
    </span>
  )
}

/**
 * Tells a viewer that what they watch may no longer be how the game looks, and why. The video itself stays open to
 * watch: it goes beside the player or above the list, never over the picture.
 */
export function OutdatedNotice({ reason, count }: { reason: string; count?: ReactNode }) {
  const text = useWikiText()
  return (
    <p className="wiki-outdated-notice" role="note">
      <WikiIcon name="clock" size={16} />
      <span>
        <strong>
          {text("Nội dung có thể đã cũ", "This may be out of date")}
          {count && <> · {count}</>}
        </strong>
        {reason}
      </span>
    </p>
  )
}
