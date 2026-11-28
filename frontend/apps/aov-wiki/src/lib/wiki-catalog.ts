export interface WikiCatalogScope {
  region: string
  locale: string
  seasonId?: string | null
  patchVariantId?: string | null
  includeUnscoped?: boolean
  section?: string
  /**
   * The market and language the Wiki falls back to when the address names none: the saved choice, else VN and vi-VN.
   * Links leave those out, so the addresses crawlers follow are the canonical ones (ADR-022).
   */
  implied?: { region: string; locale: string }
}

export function supportedWikiLocale(value: string | null | undefined) {
  return value === "en-US" ? "en-US" : "vi-VN"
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

/** The same page without an open armory entry; every other path is returned unchanged. */
export function warehouseListPath(pathname: string) {
  const [, root, tab, entry] = pathname.split("/")
  return root === "warehouse" && tab && entry ? warehousePath(tab) : pathname
}

/**
 * The Wiki lives at the root while Stream and Admin live in folders, so people type /wiki too. That address and any
 * Wiki address under it open the same page at the root; only slashes are trimmed, so the target always stays here.
 */
export function wikiAliasTarget(pathname: string) {
  return `/${pathname.replace(/^\/wiki(?=\/|$)/i, "").replace(/^[/\\]+/, "")}`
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
 * Moving between armory tabs and entries, or between the forms of one hero, stays on one reading surface, so it must
 * not reset the scroll position.
 */
export function wikiScrollKey(pathname: string) {
  const [, root, entry] = pathname.split("/")
  if (root === "warehouse") return "/warehouse"
  return root === "hero" && entry ? `/hero/${entry}` : pathname
}

export function wikiScopeHref(path: string, scope: WikiCatalogScope) {
  if (!path.startsWith("/") || path.startsWith("//")) return path
  const target = new URL(path, "https://wiki.invalid")
  const sameSection =
    scope.section === undefined || scope.section === wikiSection(target.pathname, target.searchParams.get("tab"))
  const values = {
    region: scope.implied?.region !== scope.region && scope.region,
    locale: scope.implied?.locale !== scope.locale && scope.locale,
    season: sameSection && scope.seasonId,
    patch: sameSection && scope.patchVariantId,
    unscoped: sameSection && scope.includeUnscoped ? "1" : null,
  }
  for (const [key, value] of Object.entries(values))
    if (value && !target.searchParams.has(key)) target.searchParams.set(key, value)
  return `${target.pathname}${target.search}${target.hash}`
}
