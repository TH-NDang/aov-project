import { useMemo } from "react"
import {
  EnchantmentSetBuilder,
  type SetBuilderBranch,
  type SetBuilderEnchantment,
} from "@aov/ui/components/warehouse/enchantment-set-builder"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { startSet, type EnchantmentSet } from "@aov/ui/lib/enchantment-set"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import { WarehouseArtwork } from "../warehouse-artwork"
import { setIdsOf } from "./build-model"
import { BuildPeek } from "./build-peek"
import { BranchCard, branchSuitability, EnchantmentCard } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"

/**
 * The enchantments of a build as the game's set screen, ready to be set from the first look: a build without a set
 * shows its places empty, and the first press starts one. What a branch or an enchantment does opens on a card beside
 * the set, or above its place on a small screen, where the choices open below. `value` is the set as the address writes
 * it (`set=`, five codes).
 */
export function BuildEnchantments({
  catalog,
  value,
  onChange,
}: {
  catalog: BuildCatalog
  value: string | null
  onChange: (set: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const records = useMemo(() => [...catalog.enchantment.values()], [catalog.enchantment])
  const groups = useMemo(
    () => [...catalog.branches].sort((a, b) => a.displayOrder - b.displayOrder),
    [catalog.branches],
  )
  const branches: SetBuilderBranch[] = useMemo(
    () =>
      groups.map((group) => {
        const icon = group.icon?.currentVersion?.url
        return {
          code: group.code,
          name: warehouseText(group.translations, locale)?.name || group.code,
          color: enchantmentBranchColor(group),
          suitability: branchSuitability(group, locale),
          icon: icon ? <WikiImage src={icon} alt="" width="84" height="84" /> : null,
        }
      }),
    [groups, locale],
  )
  const enchantments: SetBuilderEnchantment[] = useMemo(
    () =>
      records.map((entry) => {
        const copy = warehouseText(entry.content.translations, locale)
        return {
          id: entry.id,
          branchCode: entry.content.branchCode,
          tier: entry.content.tier,
          position: entry.content.position,
          name: warehouseName(entry, locale),
          summary: copy?.summary,
          description: copy?.description,
          icon: <WarehouseArtwork entry={entry} kind="enchantments" />,
          use: entry.content,
        }
      }),
    [records, locale],
  )
  if (!branches.length || !enchantments.length) return null

  const codes = branches.map((branch) => branch.code)
  const set = setIdsOf(value, records)
  const write = (next: EnchantmentSet) =>
    onChange(next.map((id) => records.find((entry) => entry.id === id)?.code ?? "").join(",") || null)
  return (
    <BuildPeek
      card={(piece) => {
        const entry = records.find((candidate) => candidate.id === piece)
        if (entry) return <EnchantmentCard entry={entry} branches={groups} />
        const branch = groups.find((group) => group.code === piece)
        return branch && <BranchCard branch={branch} />
      }}
    >
      {(peek) => (
        <EnchantmentSetBuilder
          branches={branches}
          enchantments={enchantments}
          value={set ?? startSet(codes[0]!, enchantments, codes)}
          blank={!set}
          onChange={write}
          text={text}
          peek={peek}
        />
      )}
    </BuildPeek>
  )
}
