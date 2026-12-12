import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../context/wiki-context"
import { modeCardsQuery } from "../../lib/mode-cards"
import { heroCatalogQuery } from "../../lib/hero-api"
import { heroSearchIndexQuery } from "../../lib/hero-search-index"
import { warehouseCatalogQuery } from "../../lib/warehouse-api"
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
  const references = useQuery({ ...wikiReferencesQuery(scope), ...enabled })
  // Every skin and skill in one small read, as the market is today, as the skins page reads skins (ADR-053).
  const index = useQuery({ ...heroSearchIndexQuery({ region: scope.region, locale }), ...enabled })
  const modes = useQuery({ ...modeCardsQuery(), ...enabled })
  const items = useQuery({ ...warehouseCatalogQuery("items", scope), ...enabled })
  const enchantments = useQuery({ ...warehouseCatalogQuery("enchantments", scope), ...enabled })
  const arcana = useQuery({ ...warehouseCatalogQuery("arcana", scope), ...enabled })
  const spells = useQuery({ ...warehouseCatalogQuery("spells", scope), ...enabled })

  const entries = useMemo(
    () =>
      searchEntries({
        locale,
        href,
        heroes: heroes.data?.items,
        references: references.data,
        index: index.data,
        modes: modes.data?.items,
        warehouse: { items: items.data, enchantments: enchantments.data, arcana: arcana.data, spells: spells.data },
        patches: options?.patches,
      }),
    [
      locale,
      href,
      heroes.data,
      references.data,
      index.data,
      modes.data,
      items.data,
      enchantments.data,
      arcana.data,
      spells.data,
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
