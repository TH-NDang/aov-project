import { useQuery } from "@tanstack/react-query"
import { itemCategoryTone } from "@aov/ui/components/item-category-icons"
import { ARCANA_MARK_TONES } from "@aov/ui/lib/arcana-marks"
import { ARCANA_PAGE_COLORS } from "@aov/ui/lib/arcana-page"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { warehouseGroupsQuery } from "../../lib/warehouse-api"
import { warehouseText, type WarehouseGroup } from "../../lib/warehouse-types"
import type { ChangeDomain } from "../../lib/wiki-patch-changes"

/** A group the entries of one part of the armory are read by. */
export interface ArmoryGroup {
  code: string
  name: string
  /** The group's own picture, for an enchantment branch. */
  icon?: string
  /** The colour the game marks it with. */
  tone?: string
}

const COLOR_NAMES: Record<(typeof ARCANA_PAGE_COLORS)[number], readonly [string, string]> = {
  RED: ["Ngọc đỏ", "Red arcana"],
  PURPLE: ["Ngọc tím", "Purple arcana"],
  GREEN: ["Ngọc xanh", "Green arcana"],
}

/**
 * The groups of each part of the armory in the game's order: the shop's for items, the branches for enchantments and
 * the colours for arcana; talents have none. Only the groups of the parts a patch `changed` are read.
 */
export function useArmoryGroups(changed: readonly ChangeDomain[]) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const shop = useQuery({ ...warehouseGroupsQuery("items", locale), enabled: changed.includes("ITEM") })
  const branches = useQuery({
    ...warehouseGroupsQuery("enchantments", locale),
    enabled: changed.includes("ENCHANTMENT"),
  })
  const read = (groups: readonly WarehouseGroup[] = [], toneOf: (group: WarehouseGroup) => string | undefined) =>
    [...groups]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((group): ArmoryGroup => ({
        code: group.code,
        name: warehouseText(group.translations, locale)?.name ?? group.code,
        icon: group.icon?.currentVersion?.url,
        tone: toneOf(group),
      }))
  return (domain: ChangeDomain): readonly ArmoryGroup[] => {
    if (domain === "ITEM") return read(shop.data, ({ code }) => itemCategoryTone(code))
    if (domain === "ENCHANTMENT") return read(branches.data, enchantmentBranchColor)
    if (domain === "ARCANA")
      return ARCANA_PAGE_COLORS.map((code) => ({
        code,
        name: text(...COLOR_NAMES[code]),
        tone: ARCANA_MARK_TONES[code].top,
      }))
    return []
  }
}
