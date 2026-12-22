import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import { OUTDATED_NAME } from "./outdated-videos"
import "./outdated-mark.css"

/** Says that a video shows a hero as it was before a rework, a new name or a new look. */
export function OutdatedMark() {
  const text = useWikiText()
  return (
    <span className="wiki-outdated">
      <WikiIcon name="clock" size={12} />
      {text(...OUTDATED_NAME)}
    </span>
  )
}
