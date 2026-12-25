const withKept = (path: string, search: URLSearchParams, keys: readonly string[]) => {
  const next = new URLSearchParams(keys.flatMap((key) => (search.get(key) ? [[key, search.get(key)!]] : [])))
  return next.size ? `${path}?${next}` : path
}

/** Where an address of the former image workspace (`/hero/media`, `/portraits`, `/media/*`) lives now. */
export function legacyMediaLocation(search: URLSearchParams, tab = search.get("tab")) {
  return tab === "badges" ? withKept("/skins/badges", search, ["q", "ruleset"]) : withKept("/files", search, ["q"])
}

/** Where a part that `/files` held under a `tab` lives now, or none when the address asks for the images. */
export function movedMediaPart(search: URLSearchParams) {
  const tab = search.get("tab")
  if (tab === "sources") return withKept("/files/sources", search, ["q", "collection", "file", "orphans"])
  if (tab === "storage") return "/system/storage"
  return tab ? legacyMediaLocation(search) : null
}
