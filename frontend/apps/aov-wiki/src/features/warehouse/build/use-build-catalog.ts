import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../../context/wiki-context"
import { warehouseCatalogQuery, warehouseGroupsQuery } from "../../../lib/warehouse-api"
import type { PublishedWarehouseRecord, WarehouseGroup } from "../../../lib/warehouse-types"
import {
  isRetiredSpell,
  spellRows,
  type WarehouseEnchantment,
  type WarehouseItem,
  type WarehouseSpell,
} from "../use-item-catalog"
import { pageArcanaOf } from "./arcana-page-model"
import { pathItemsOf } from "./build-path"

const NONE: PublishedWarehouseRecord[] = []
const NO_GROUPS: WarehouseGroup[] = []

/** The four catalogs a build is made from, in the scope the Wiki shows, with each entry found by its code. */
export function useBuildCatalog() {
  const scope = useWikiContext()
  const items = useQuery(warehouseCatalogQuery("items", scope))
  const itemGroups = useQuery(warehouseGroupsQuery("items", scope.locale))
  const enchantments = useQuery(warehouseCatalogQuery("enchantments", scope))
  const branches = useQuery(warehouseGroupsQuery("enchantments", scope.locale))
  const arcana = useQuery(warehouseCatalogQuery("arcana", scope))
  const spells = useQuery(warehouseCatalogQuery("spells", scope))
  const queries = [items, enchantments, arcana, spells]

  const itemEntries = items.data ?? NONE
  const enchantmentEntries = enchantments.data ?? NONE
  const arcanaEntries = arcana.data ?? NONE
  const spellEntries = spells.data ?? NONE
  const catalog = useMemo(() => {
    const itemList = itemEntries.filter((entry): entry is WarehouseItem => entry.kind === "items")
    const enchantmentList = enchantmentEntries.filter(
      (entry): entry is WarehouseEnchantment => entry.kind === "enchantments",
    )
    // A retired talent can still be named by an old link, so it is found by code, but it is not offered.
    const spellList = spellRows(spellEntries, scope.locale)
    return {
      items: itemList,
      item: new Map(itemList.map((entry) => [entry.code, entry])),
      pathItem: pathItemsOf(itemList),
      enchantment: new Map(enchantmentList.map((entry) => [entry.code, entry])),
      spells: spellList.filter((entry) => !isRetiredSpell(entry)),
      spell: new Map<string, WarehouseSpell>(spellList.map((entry) => [entry.code, entry])),
      arcana: pageArcanaOf(arcanaEntries),
    }
  }, [itemEntries, enchantmentEntries, arcanaEntries, spellEntries, scope.locale])

  return {
    ...catalog,
    itemGroups: itemGroups.data ?? NO_GROUPS,
    branches: branches.data ?? NO_GROUPS,
    enchantmentEntries,
    arcanaEntries,
    loading: queries.some((query) => query.isPending),
    failed: queries.some((query) => query.isError && !query.data),
    retry: () => queries.forEach((query) => query.isError && void query.refetch()),
  }
}

export type BuildCatalog = ReturnType<typeof useBuildCatalog>
