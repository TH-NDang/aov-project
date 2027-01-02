export interface WikiCatalogScope {
  region: string
  locale: string
  seasonId?: string | null
  patchVariantId?: string | null
  includeUnscoped?: boolean
  section?: string
  /**
   * The market the Wiki falls back to when the address names none: the saved choice, else VN. Links leave it out, so
   * the addresses crawlers follow are the canonical ones (ADR-022). The language is the address prefix (ADR-039).
   */
  implied?: { region: string }
}

export function wikiScopeKey(scope: WikiCatalogScope) {
  return [
    scope.region,
    scope.locale,
    scope.seasonId || "",
    scope.patchVariantId || "",
    !!scope.includeUnscoped,
  ] as const
}

export function wikiCatalogParameters(scope: WikiCatalogScope, historical = true) {
  const query = new URLSearchParams({ region: scope.region, locale: scope.locale })
  if (historical) {
    if (scope.seasonId) query.set("seasonId", scope.seasonId)
    if (scope.patchVariantId) query.set("patchVariantId", scope.patchVariantId)
    if ((scope.seasonId || scope.patchVariantId) && scope.includeUnscoped) query.set("includeUnscoped", "true")
  }
  return query
}

export function wikiSection(pathname: string, tab: string | null) {
  const [, root = "", segment] = pathname.split("/")
  return root === "warehouse" ? `warehouse/${segment || tab || "items"}` : root
}

export const WAREHOUSE_TABS = ["items", "enchantments", "arcana", "spells"] as const

/** The armory's tab and entry live in the path because a static page cannot vary by query string. */
export function warehousePath(tab: string, entry?: string | null) {
  return `/warehouse/${tab}${entry ? `/${encodeURIComponent(entry)}` : ""}`
}

/** The same page without an open armory entry; every other path is returned unchanged, the Build page's hero too. */
export function warehouseListPath(pathname: string) {
  const [, root, tab, entry] = pathname.split("/")
  return root === "warehouse" && tab && tab !== "builds" && entry ? warehousePath(tab) : pathname
}

/** Links from before the tab and entry moved into the path keep opening the same view. */
export function legacyWarehouseTarget(search: string) {
  const params = new URLSearchParams(search)
  const requested = params.get("tab")
  const tab = WAREHOUSE_TABS.find((candidate) => candidate === requested) ?? "items"
  const path = warehousePath(tab, params.get("item"))
  params.delete("tab")
  params.delete("item")
  return params.size ? `${path}?${params}` : path
}

/**
 * Opening an entry of an armory tab, another hero of the build page or another form of one hero stays on one reading
 * surface, so it keeps the scroll position. Another armory tab is another list and starts at its top.
 */
export function wikiScrollKey(pathname: string) {
  const [, root, entry] = pathname.split("/")
  if (root === "warehouse") return `/warehouse/${entry ?? ""}`
  // Another market's links take the place of the ones in view.
  if (root === "official-links") return "/official-links"
  // Another hero takes the place of the one whose counters are in view.
  if (root === "matchups" && entry) return "/matchups/hero"
  return root === "hero" && entry ? `/hero/${entry}` : pathname
}

export function wikiScopeHref(path: string, scope: WikiCatalogScope) {
  if (!path.startsWith("/") || path.startsWith("//")) return path
  const target = new URL(path, "https://wiki.invalid")
  const sameSection =
    scope.section === undefined || scope.section === wikiSection(target.pathname, target.searchParams.get("tab"))
  const values = {
    region: scope.implied?.region !== scope.region && scope.region,
    season: sameSection && scope.seasonId,
    // The test server's page names its patch by code in the same place, which is no version to read a page at.
    patch: sameSection && scope.section !== "updates" && scope.patchVariantId,
    unscoped: sameSection && scope.includeUnscoped ? "1" : null,
  }
  for (const [key, value] of Object.entries(values))
    if (value && !target.searchParams.has(key)) target.searchParams.set(key, value)
  return `${target.pathname}${target.search}${target.hash}`
}
