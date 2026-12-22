import type { ReactNode } from "react"
import { Link } from "react-router"
import { Glanced } from "../../../components/match-glance"
import type { CompetitionMatch } from "../../../lib/match-model"
import "./fact-row.css"

/**
 * A fact on a line: the pictures of whom it is about, what it says and its figure. The whole line opens the games it
 * counts; `said` is the line in one sentence, where its parts would not read as one. A line about one match (`entry`)
 * shows it at a glance first, where the page offers that. A `nested` line holds links of its own, such as the teams it
 * names: the way through the whole line then lies under its words, which let a pointer through to it everywhere but on
 * those links.
 */
export function FactRow({
  to,
  entry,
  art,
  figure,
  said,
  wide = false,
  nested = false,
  children,
}: {
  to: string
  entry?: CompetitionMatch | null
  art?: ReactNode
  figure?: ReactNode
  said?: string
  /** The figure is a long strip: on a phone it takes its own line under the words. */
  wide?: boolean
  nested?: boolean
  children: ReactNode
}) {
  const parts = (
    <>
      {art && <span className="tn-fact-art">{art}</span>}
      <span className="tn-fact-text">{children}</span>
      {figure && <span className="tn-fact-figure">{figure}</span>}
    </>
  )
  const line = nested ? (
    <Link to={to} aria-label={said} className="tn-fact-cover" />
  ) : (
    <Link to={to} aria-label={said}>
      {parts}
    </Link>
  )
  return (
    <li className="tn-fact-row" data-wide-figure={wide || undefined} data-nested={nested || undefined}>
      {entry ? <Glanced entry={entry}>{line}</Glanced> : line}
      {nested && <div className="tn-fact-line">{parts}</div>}
    </li>
  )
}
