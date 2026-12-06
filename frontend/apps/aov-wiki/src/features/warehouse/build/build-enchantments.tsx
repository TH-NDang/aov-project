import { useMemo, type CSSProperties } from "react"
import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import {
  EnchantmentSetBuilder,
  type SetBuilderBranch,
  type SetBuilderEnchantment,
} from "@aov/ui/components/warehouse/enchantment-set-builder"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { startSet, type EnchantmentSet } from "@aov/ui/lib/enchantment-set"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import { useWikiReferences } from "../../../lib/use-wiki-references"
import {
  warehouseName,
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseGroup,
} from "../../../lib/warehouse-types"
import { WarehouseArtwork } from "../warehouse-artwork"
import type { WarehouseEnchantment } from "../use-item-catalog"
import { setIdsOf } from "./build-model"
import "./build-enchantments.css"

/** A branch description that opens with its suitability label reads as the suitability alone. */
const suitabilityOf = (description: string | null | undefined) =>
  description?.replace(/^\s*(thích hợp|suits?)\s*:\s*/i, "").trim() || null

/**
 * The enchantments of a build as the game's set screen: pick a primary branch, its three tiers and two secondary
 * enchantments, and read each one beside the set. `value` is the set as the address writes it (`set=`, five codes); a
 * build without a set first asks for its primary branch.
 */
export function BuildEnchantments({
  entries,
  groups,
  value: codesInAddress,
  onChange,
}: {
  entries: PublishedWarehouseRecord[]
  groups: WarehouseGroup[]
  value: string | null
  onChange: (set: string | null) => void
}) {
  const scope = useWikiContext()
  const text = (vi: string, en: string) => wikiText(scope.locale, vi, en)
  const references = useWikiReferences(scope)

  const records = useMemo(
    () => entries.filter((entry): entry is WarehouseEnchantment => entry.kind === "enchantments"),
    [entries],
  )
  const branches: SetBuilderBranch[] = useMemo(
    () =>
      groups.map((group) => {
        const copy = warehouseText(group.translations, scope.locale)
        const icon = group.icon?.currentVersion?.url
        return {
          code: group.code,
          name: copy?.name || group.code,
          color: enchantmentBranchColor(group),
          suitability: suitabilityOf(copy?.description),
          icon: icon ? <WikiImage src={icon} alt="" width="84" height="84" /> : null,
        }
      }),
    [groups, scope.locale],
  )
  const enchantments: SetBuilderEnchantment[] = useMemo(
    () =>
      records.map((entry) => {
        const copy = warehouseText(entry.content.translations, scope.locale)
        return {
          id: entry.id,
          branchCode: entry.content.branchCode,
          tier: entry.content.tier,
          position: entry.content.position,
          name: warehouseName(entry, scope.locale),
          summary: copy?.summary,
          description: copy?.description,
          icon: <WarehouseArtwork entry={entry} kind="enchantments" />,
          use: entry.content,
        }
      }),
    [records, scope.locale],
  )

  // The set is read from its codes. A build without one starts from the primary branch the reader picks.
  const codes = branches.map((branch) => branch.code)
  const value = setIdsOf(codesInAddress, records)
  const write = (next: EnchantmentSet) =>
    onChange(next.map((id) => records.find((entry) => entry.id === id)?.code ?? "").join(",") || null)

  if (!branches.length || !enchantments.length) return null
  if (!value)
    return (
      <div className="wiki-build-branches">
        <p>{text("Chọn nhánh chính để bắt đầu bộ phù hiệu.", "Pick the primary branch to start the set.")}</p>
        <ul>
          {branches.map((branch) => (
            <li key={branch.code}>
              <button
                type="button"
                style={{ "--branch": branch.color } as CSSProperties}
                onClick={() => write(startSet(branch.code, enchantments, codes))}
              >
                <span className="wiki-build-branch-art">{branch.icon}</span>
                <strong>{branch.name}</strong>
                {branch.suitability && <span>{branch.suitability}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <EnchantmentSetBuilder
      branches={branches}
      enchantments={enchantments}
      value={value}
      onChange={write}
      text={text}
      renderText={(body) => (
        <EntityRichText
          text={body}
          entities={references.data?.entities}
          locale={scope.locale}
          fallbackLocale={references.data?.fallbackLocale}
          autoRecognize={references.data?.autoRecognize ?? false}
          context="wiki"
        />
      )}
    />
  )
}
