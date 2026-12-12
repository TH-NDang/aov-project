import { Link } from "react-router"
import { useWikiText } from "../context/wiki-context"
import { useWayUp } from "../lib/use-way-up"
import { WikiIcon } from "./wiki-icon"
import "./wiki-way-up.css"

/**
 * The way up from a page of its own to the section above it, on wide screens: one link naming that section. The logo
 * and the sidebar already lead home and to every section, and the page names itself in its title, so a whole trail would
 * only repeat them. When the reader came down from that section in this visit, the link goes back to it, so it stands as
 * they left it, with its filters and where it was scrolled; otherwise it opens the section.
 */
export function WikiWayUp({ label, to, className }: { label: string; to: string; className?: string }) {
  const t = useWikiText()
  const wayUp = useWayUp()
  return (
    <Link
      className={className ? `wiki-way-up ${className}` : "wiki-way-up"}
      to={to}
      aria-label={t(`Về ${label}`, `Back to ${label}`)}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        if (wayUp(to)) event.preventDefault()
      }}
    >
      <WikiIcon name="chevronLeft" size={16} />
      <span>{label}</span>
    </Link>
  )
}
