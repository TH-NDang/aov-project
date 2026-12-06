import { useNavigate } from "react-router"
import { useBackPage } from "../lib/use-back-page"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./back-step.css"

/**
 * The way back to the page read before this one, at the head of the main sections: the page it leads to by name on a
 * computer, its sign alone on a phone. It goes where Back goes, which, as a page keeps one entry of the history however
 * much was done on it, is always the page before. The first page of a visit has no way back to show.
 */
export function BackStep() {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const back = useBackPage()
  if (!back) return null
  const label = back.name ? text(`Quay lại: ${back.name}`, `Back to ${back.name}`) : text("Quay lại", "Back")
  return (
    <button type="button" className="hub-back" aria-label={label} title={label} onClick={() => navigate(-1)}>
      <StreamIcon name="chevronLeft" size={16} />
      <span aria-hidden="true">{back.name ?? text("Quay lại", "Back")}</span>
    </button>
  )
}
