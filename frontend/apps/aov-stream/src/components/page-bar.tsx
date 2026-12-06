import type { ReactNode } from "react"
import { useNavigate } from "react-router"
import { hasPageBefore } from "../lib/page-history"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./page-bar.css"

/**
 * The bar of a phone page that stands on its own instead of under the main tabs: the way back at the left, the page's
 * name in the middle and its menu at the right. Back returns where the reader came from, or to the feed when the page
 * was opened directly. Like the post page, this is a deliberate exception to Stream's top bar, asked for by the owner.
 */
export function PageBar({ title, menu }: { title: string; menu?: ReactNode }) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  return (
    <header className="page-bar">
      <button
        type="button"
        className="page-bar-back"
        aria-label={text("Trở lại", "Back")}
        title={text("Trở lại", "Back")}
        onClick={() => (hasPageBefore() ? navigate(-1) : navigate("/"))}
      >
        <StreamIcon name="chevronLeft" size={24} />
      </button>
      <strong className="page-bar-title">{title}</strong>
      <span className="page-bar-menu">{menu}</span>
    </header>
  )
}
