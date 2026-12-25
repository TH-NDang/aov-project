import type { ReactNode } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import "./glance-more.css"

/** The way on from a team's or a player's card at a glance to their page: the whole foot of the card. */
export function GlanceMore({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="tn-glance-more" to={to} data-sheet-foot>
      {children}
      <StreamIcon name="arrow" size={14} />
    </Link>
  )
}
