/**
 * Where an address of the former image workspace (`/hero/media`, `/portraits`, `/media/*`) lives in file
 * management: its badge tab in the badge part, its head, portrait and cover tabs in the hero image part. The search
 * and ruleset carry over.
 */
export function legacyMediaLocation(search: URLSearchParams, tab?: string) {
  const next = new URLSearchParams({ tab: (tab ?? search.get("tab")) === "badges" ? "badges" : "heroes" })
  for (const key of ["q", "ruleset"]) {
    const value = search.get(key)
    if (value) next.set(key, value)
  }
  return `/files?${next}`
}
