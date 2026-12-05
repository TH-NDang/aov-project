import { STATS_KEYS } from "./statistics-routes.ts"

export type CompetitionTab = "overview" | "matches" | "stats" | "teams" | "info"

/** What else the address may hold, each belonging to one tab: the filters of the schedule and what is open inside. */
const TAB_KEYS: Partial<Record<CompetitionTab, string[]>> = {
  // The schedule and the bracket share one tab: its filters, how it reads, and the step a table is read at.
  matches: ["scope", "stage", "team", "date", "view", "part", "at"],
  stats: STATS_KEYS,
}

/** The address of a tab as it opens: nothing any tab has written there goes along, its own neither. */
export function freshTab(current: URLSearchParams, tab: CompetitionTab): URLSearchParams {
  const next = new URLSearchParams(current)
  for (const key of Object.values(TAB_KEYS).flat()) next.delete(key)
  if (tab === "overview") next.delete("tab")
  else next.set("tab", tab)
  return next
}
