import { useSearchParams } from "react-router"
import { isMarketMark, type MarketMark } from "../../lib/skin-markets"
import { isSkinView, type SkinView } from "../../lib/skin-sections"
import { isObtainWay, type ObtainWay } from "../../lib/skin-tiers"

export type FilterKey = "hero" | "tier" | "obtain" | "market"

const FILTER_KEYS: readonly FilterKey[] = ["hero", "tier", "obtain", "market"]

/** The view of an address made before the views: heroes A–Z, or each hero's skins A–Z, now the whole list A–Z. */
function legacyView(parameters: URLSearchParams): SkinView {
  if (parameters.get("skinSort") === "name") return "name"
  return parameters.get("heroSort") === "name" ? "hero-name" : "hero"
}

/** The filters and the view of the collection, kept in the address so a view can be shared. */
export function useSkinFilters() {
  const [parameters, setParameters] = useSearchParams()
  const hero = parameters.get("hero") || ""
  const tier = parameters.get("tier") || ""
  const way = parameters.get("obtain") || ""
  const obtain: ObtainWay | "" = isObtainWay(way) ? way : ""
  const mark = parameters.get("market") || ""
  const market: MarketMark | "" = isMarketMark(mark) ? mark : ""
  /** An exact label from an address made before labels were grouped; the page swaps it for its tier once loaded. */
  const legacyLabel = parameters.get("rarity") || ""
  const asked = parameters.get("sort") || ""
  const view: SkinView = isSkinView(asked) ? asked : legacyView(parameters)
  const activeFilters = (hero ? 1 : 0) + (tier ? 1 : 0) + (obtain ? 1 : 0) + (market ? 1 : 0)

  function update(key: FilterKey, value: string) {
    const next = new URLSearchParams(parameters)
    if (value) next.set(key, value)
    else next.delete(key)
    setParameters(next)
  }

  /** The internal address of the collection with one filter set to a value, or cleared, and the rest kept. */
  function pathWith(key: FilterKey, value: string) {
    const next = new URLSearchParams(parameters)
    if (value) next.set(key, value)
    else next.delete(key)
    const query = next.toString()
    return query ? `/skins?${query}` : "/skins"
  }

  /** Lays the collection out another way; the default view leaves the address without one. */
  function setView(value: SkinView) {
    const next = new URLSearchParams(parameters)
    next.delete("heroSort")
    next.delete("skinSort")
    if (value === "hero") next.delete("sort")
    else next.set("sort", value)
    setParameters(next)
  }

  function clear(keys: readonly FilterKey[] = FILTER_KEYS) {
    const next = new URLSearchParams(parameters)
    for (const key of keys) next.delete(key)
    setParameters(next)
  }

  /** Puts the tier of an old label address in its place, without a step in the history. */
  function replaceLegacyLabel(value: string) {
    const next = new URLSearchParams(parameters)
    next.delete("rarity")
    if (value) next.set("tier", value)
    setParameters(next, { replace: true })
  }

  return {
    hero,
    tier,
    obtain,
    market,
    legacyLabel,
    view,
    /** How many of the hero, tier, way and market filters are set. */
    activeFilters,
    hasFilters: activeFilters > 0,
    update,
    pathWith,
    setView,
    clear,
    replaceLegacyLabel,
  }
}

export type SkinFilters = ReturnType<typeof useSkinFilters>
