import { createContext, useContext, type ReactElement } from "react"

/** What a name leads to: a team's page or a player's. */
export type NameKind = "TEAM" | "PLAYER"

/**
 * How a page shows a team or a player at a glance from a name that leads to their page, without leaving the page: the
 * name comes back wrapped in whatever does that there. A page that cannot provides nothing, and neither does a card
 * that is itself a glance; the name then only opens the page.
 */
export type NameGlance = (kind: NameKind, id: string, line: ReactElement) => ReactElement

const Glance = createContext<NameGlance | null>(null)

export const NameGlanceProvider = Glance.Provider

/** The glance a page offers from the names on it, if any. */
export const useNameGlance = () => useContext(Glance)
