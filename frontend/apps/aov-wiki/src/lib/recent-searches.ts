/**
 * What this reader searched for last and then opened, newest first, kept in this browser only so the search can offer
 * it again. A convenience: where storage is missing or refused, the list is simply empty.
 */
const KEY = "wiki-recent-searches"
const KEPT = 6

export function readRecentSearches(): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as unknown
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []
  } catch {
    return []
  }
}

export function rememberSearch(search: string) {
  const kept = search.trim().replace(/\s+/g, " ")
  if (!kept) return
  try {
    const folded = kept.toLocaleLowerCase()
    const next = [kept, ...readRecentSearches().filter((entry) => entry.toLocaleLowerCase() !== folded)].slice(0, KEPT)
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage refused: nothing is remembered.
  }
}

export function forgetSearches() {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // Storage refused: there was nothing kept either.
  }
}
