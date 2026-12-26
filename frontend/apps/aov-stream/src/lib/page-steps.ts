/**
 * The history of a visit as the reader moves through it: one entry for each page read, whatever was done on it. The
 * page each entry holds, for the way back to it, is kept by `@aov/ui/lib/page-trail`.
 */

/** Where an address leads: its path, which a step within the page may leave out, and its query. */
export type Address = { pathname?: string; search?: string }

/** Keys of the address that open a view of their own over a page, which Back closes: a post read over the feed. */
const OPENS = ["post"]

/** The panels a view opens by its name alone. */
const LISTS = ["heroes", "tiers", "players", "clubs", "games", "mvps"]

/**
 * The kind of panel open over the statistics of a competition, or null on the statistics alone and on the other tabs:
 * every hero, the heroes in tiers, one hero, every player in numbers, one player, one team, every team in numbers, the
 * search of the games, the games a link names or every player named the best of a game. The games of one link are a page apart from those of another, though not from
 * themselves in another order.
 */
function statsPage(params: URLSearchParams): string | null {
  if (params.get("tab") !== "stats") return null
  if (params.get("hero")) return "hero"
  if (params.get("profile")) return "player"
  const view = params.get("view")
  if (view === "teams") return params.get("club") ? "team" : null
  if (view === "found")
    return `found?${[...params]
      .filter(([key]) => key !== "sort")
      .map(([key, value]) => `${key}=${value}`)
      .sort()
      .join("&")}`
  return LISTS.find((list) => list === view) ?? null
}

/**
 * Whether a step from `from` to `to` adds an entry to the history: it does for another page, for a view of its own
 * opened over the same one, and for a panel of the statistics of another kind than the one in view, so that Back from
 * a hero comes back to the statistics it was opened over, and Back from a player to the hero they were opened from.
 * Another tab, filter, order or game of the page in view, and another hero, player or team beside the one in view, take
 * the place of its entry, so Back leaves the page in one step however much was done on it.
 */
export function addsEntry(from: Address, to: Address): boolean {
  if ((to.pathname ?? from.pathname) !== from.pathname) return true
  const [before, after] = [new URLSearchParams(from.search), new URLSearchParams(to.search)]
  if (OPENS.some((key) => after.has(key) && after.get(key) !== before.get(key))) return true
  const page = statsPage(after)
  return page !== null && page !== statsPage(before)
}

/** Keys of the address that say which part of a page is open, down to a page of its own within it. */
const PLACE_KEYS = ["tab", "view", "hero", "profile", "club"]

/** Whether the entry at `address` holds the part of a page that `to` leads to, whatever filter or order it had. */
export function holdsPlace(address: string, to: string): boolean {
  const [path, query] = address.split("#")[0]!.split("?")
  const [wantedPath, wantedQuery] = to.split("#")[0]!.split("?")
  if (path !== wantedPath) return false
  const [held, wanted] = [new URLSearchParams(query), new URLSearchParams(wantedQuery)]
  return PLACE_KEYS.every((key) => held.get(key) === wanted.get(key))
}
