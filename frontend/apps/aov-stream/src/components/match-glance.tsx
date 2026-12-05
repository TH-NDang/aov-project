import { createContext, useContext, type ReactElement } from "react"
import type { CompetitionMatch } from "../lib/match-model"

/**
 * How a page shows a match at a glance from a line that leads to it, without leaving the page: the line comes back
 * wrapped in whatever does that there. A page that cannot provides nothing, and the line only opens the match.
 */
export type MatchGlance = (entry: CompetitionMatch, line: ReactElement, place: GlancePlace) => ReactElement
/** Where the glance opens: beside a line, or below one that spans the page and leaves no room at its sides. */
export type GlancePlace = "beside" | "below"

const Glance = createContext<MatchGlance | null>(null)

export const MatchGlanceProvider = Glance.Provider

/** A line that leads to a match (a link), shown at a glance where the page offers it. */
export function Glanced({
  entry,
  place = "beside",
  children,
}: {
  entry: CompetitionMatch
  place?: GlancePlace
  children: ReactElement
}) {
  const glance = useContext(Glance)
  return glance ? glance(entry, children, place) : children
}
