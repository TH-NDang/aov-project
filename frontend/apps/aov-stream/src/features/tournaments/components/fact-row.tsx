import type { ReactNode } from "react"
import { Link } from "react-router"
import { Glanced } from "../../../components/match-glance"
import type { CompetitionMatch } from "../../../lib/match-model"
import "./fact-row.css"

/**
 * A fact on a line: the pictures of whom it is about, what it says and its figure. The whole line opens the games it
 * counts; `said` is the line in one sentence, where its parts would not read as one. A line about one match (`entry`)
 * shows it at a glance first, where the page offers that.
 */
export function FactRow({
  to,
  entry,
  art,
  figure,
  said,
  children,
}: {
  to: string
  entry?: CompetitionMatch | null
  art?: ReactNode
  figure?: ReactNode
  said?: string
  children: ReactNode
}) {
  const line = (
    <Link to={to} aria-label={said}>
      {art && <span className="tn-fact-art">{art}</span>}
      <span className="tn-fact-text">{children}</span>
      {figure && <span className="tn-fact-figure">{figure}</span>}
    </Link>
  )
  return <li className="tn-fact-row">{entry ? <Glanced entry={entry}>{line}</Glanced> : line}</li>
}
