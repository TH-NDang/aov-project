import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../context/wiki-context"
import { modeCardsQuery } from "../../lib/mode-cards"
import { heroCatalogQuery, heroNamesQuery } from "../../lib/hero-api"
import { heroSearchIndexQuery } from "../../lib/hero-search-index"
import { warehouseCatalogQuery, warehouseRemovedQuery } from "../../lib/warehouse-api"
import type { PublishedWarehouseRecord } from "../../lib/warehouse-types"
import { wikiReferencesQuery } from "../../lib/wiki-references"
import { searchEntries } from "./search-entries"

/**
 * Everything the search can find, read from the answers the Wiki already keeps (most of them stored in the browser
 * between visits). Nothing is asked for until the search opens; each part joins the results as it arrives.
 */
export function useSearchEntries(active: boolean) {
  const scope = useWikiContext()
  const { locale, href, options } = scope
  const enabled = { enabled: active }
  const heroes = useQuery({ ...heroCatalogQuery(scope), ...enabled })
  // The names of other markets join when they arrive; the search never waits for them.
  const names = useQuery({ ...heroNamesQuery(scope.region), ...enabled })
  const references = useQuery({ ...wikiReferencesQuery(scope), ...enabled })
  // Every skin and skill in one small read, as the market is today, as the skins page reads skins (ADR-053).
  const index = useQuery({ ...heroSearchIndexQuery({ region: scope.region, locale }), ...enabled })
  const modes = useQuery({ ...modeCardsQuery(locale), ...enabled })
  const items = useQuery({ ...warehouseCatalogQuery("items", scope), ...enabled })
  const enchantments = useQuery({ ...warehouseCatalogQuery("enchantments", scope), ...enabled })
  const arcana = useQuery({ ...warehouseCatalogQuery("arcana", scope), ...enabled })
  const spells = useQuery({ ...warehouseCatalogQuery("spells", scope), ...enabled })
  // What the game has removed is found too, marked as such (ADR-065); it never holds the search up.
  const removedOn = { enabled: active && !scope.seasonId && !scope.patchVariantId }
  const removedItems = useQuery({ ...warehouseRemovedQuery("items", scope), ...removedOn })
  const removedEnchantments = useQuery({ ...warehouseRemovedQuery("enchantments", scope), ...removedOn })
  const removedArcana = useQuery({ ...warehouseRemovedQuery("arcana", scope), ...removedOn })
  const removedSpells = useQuery({ ...warehouseRemovedQuery("spells", scope), ...removedOn })

  const entries = useMemo(
    () =>
      searchEntries({
        locale,
        href,
        heroes: heroes.data?.items,
        names: names.data,
        references: references.data,
        index: index.data,
        modes: modes.data?.items,
        warehouse: {
          items: withRemoved(items.data, removedItems.data),
          enchantments: withRemoved(enchantments.data, removedEnchantments.data),
          arcana: withRemoved(arcana.data, removedArcana.data),
          spells: withRemoved(spells.data, removedSpells.data),
        },
        patches: options?.patches,
      }),
    [
      locale,
      href,
      heroes.data,
      names.data,
      references.data,
      index.data,
      modes.data,
      items.data,
      enchantments.data,
      arcana.data,
      spells.data,
      removedItems.data,
      removedEnchantments.data,
      removedArcana.data,
      removedSpells.data,
      options?.patches,
    ],
  )
  const parts = [heroes, references, index, modes, items, enchantments, arcana, spells]
  return {
    entries,
    /** Some part is still on its way. */
    pending: active && parts.some((part) => part.isPending),
    /** Some part could not be read and none of it is kept from before. */
    failed: parts.some((part) => part.isLoadingError),
    retry: () => parts.forEach((part) => part.isLoadingError && void part.refetch()),
  }
}

/** A catalog with the removed entries it does not hold after it; none while the catalog itself is on its way. */
function withRemoved<T extends PublishedWarehouseRecord>(current: T[] | undefined, removed: T[] | undefined) {
  if (!current || !removed?.length) return current
  const listed = new Set(current.map((entry) => entry.id))
  return [...current, ...removed.filter((entry) => !listed.has(entry.id))]
}
