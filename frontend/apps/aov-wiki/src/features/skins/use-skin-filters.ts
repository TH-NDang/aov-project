import { useSearchParams } from "react-router"
import type { HeroSort, SkinSort } from "../../lib/skin-groups"
import { isObtainWay, type ObtainWay } from "../../lib/skin-tiers"

export type FilterKey = "q" | "hero" | "tier" | "obtain" | "heroSort" | "skinSort"

/** The search, the filters and the two orders of the collection, kept in the address so a view can be shared. */
export function useSkinFilters() {
  const [parameters, setParameters] = useSearchParams()
  const search = (parameters.get("q") || "").slice(0, 120)
  const hero = parameters.get("hero") || ""
  const tier = parameters.get("tier") || ""
  const way = parameters.get("obtain") || ""
  const obtain: ObtainWay | "" = isObtainWay(way) ? way : ""
  /** An exact label from an address made before labels were grouped; the page swaps it for its tier once loaded. */
  const legacyLabel = parameters.get("rarity") || ""
  const heroOrder = parameters.get("heroSort")
  const heroSort: HeroSort = heroOrder === "fewest" || heroOrder === "name" ? heroOrder : "most"
  const skinSort: SkinSort = parameters.get("skinSort") === "name" ? "name" : "tier"
  const activeFilters = (hero ? 1 : 0) + (tier ? 1 : 0) + (obtain ? 1 : 0)

  function update(key: FilterKey, value: string) {
    const next = new URLSearchParams(parameters)
    if (value) next.set(key, value)
    else next.delete(key)
    setParameters(next, { replace: key === "q" })
  }

  function clear(keys: FilterKey[] = ["q", "hero", "tier", "obtain"]) {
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
    search,
    hero,
    tier,
    obtain,
    legacyLabel,
    heroSort,
    skinSort,
    /** How many of the hero, tier and way filters are set; the search is counted apart. */
    activeFilters,
    hasFilters: !!search || activeFilters > 0,
    update,
    clear,
    replaceLegacyLabel,
  }
}

export type SkinFilters = ReturnType<typeof useSkinFilters>
