import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { warehouseText, type WarehouseGroup } from "../../lib/warehouse-types"

/** The name of a shop group by its code, in the reader's language; "Other" for items of no known group. */
export function useShopGroupName(groups: readonly WarehouseGroup[]) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (code: string | null) =>
    code === null
      ? text("Khác", "Other")
      : (warehouseText(groups.find((group) => group.code === code)?.translations ?? [], locale)?.name ?? code)
}
