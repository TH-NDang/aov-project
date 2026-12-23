import { useQueryClient } from "@tanstack/react-query"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { warehouseText, type EnchantmentContent } from "@aov/ui/lib/warehouse-content"
import { invalidateWarehouseCatalogs, warehouseApi } from "../../api/warehouse-api"
import type { ArmoryEntry } from "../../model/armory-list"
import type { WarehouseMetadata } from "../../model/warehouse-types"
import { WarehouseOrderPicker } from "./warehouse-order-picker"

const byPlace = (a: ArmoryEntry<"enchantments">, b: ArmoryEntry<"enchantments">) =>
  (a.content.position ?? 999) - (b.content.position ?? 999) || a.code.localeCompare(b.code)

/** The order of the enchantments of one tier, set for the whole tier at once. */
export function EnchantmentOrder({
  content: { branchCode, tier },
  enchantments,
  branches,
  locale,
  unsaved,
}: {
  content: EnchantmentContent
  enchantments: ArmoryEntry<"enchantments">[]
  branches: WarehouseMetadata[]
  locale: string
  /** The order is written straight to the drafts, so what is typed here has to be there first. */
  unsaved: boolean
}) {
  const client = useQueryClient()
  const branch = branches.find((entry) => entry.code === branchCode)
  const peers = enchantments
    .filter(({ content }) => content.branchCode === branchCode && content.tier === tier)
    .sort(byPlace)
  return (
    <WarehouseOrderPicker
      label="Thứ tự trong cấp"
      contextLabel={`${warehouseText(branch?.translations ?? [], locale)?.name ?? branchCode}, cấp ${["I", "II", "III"][tier - 1]}`}
      items={peers.map((entry) => ({
        id: entry.id,
        name: warehouseText(entry.content.translations, locale)?.name ?? entry.code,
        iconAssetId: entry.content.iconAssetId,
        color: enchantmentBranchColor(branch ?? { code: branchCode, color: null }),
      }))}
      disabled={unsaved}
      disabledReason={unsaved ? "Lưu thay đổi trước khi sắp xếp." : undefined}
      blockedReason={
        peers.some(({ revision }) => revision.state !== "DRAFT" || revision.cause === "TRANSLATION_UPDATE")
          ? "Cả cấp phải có bản nháp trước khi sắp xếp: sửa và lưu nháp từng phù hiệu trong cấp này."
          : undefined
      }
      onSave={async (ids) => {
        const entries = ids.flatMap((id) => peers.find((entry) => entry.id === id) ?? [])
        if (!entries.length || entries.length !== ids.length)
          throw new Error("The enchantment list has changed. Close and reopen ordering.")
        try {
          await warehouseApi.reorderEnchantments(entries[0].revision.rulesetId, branchCode, tier, entries)
        } finally {
          await invalidateWarehouseCatalogs(client)
        }
      }}
    />
  )
}
