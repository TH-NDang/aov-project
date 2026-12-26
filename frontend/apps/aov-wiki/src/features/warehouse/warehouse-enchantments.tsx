import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import type { CSSProperties } from "react"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { enchantmentColumn } from "@aov/ui/lib/warehouse-content"
import { enchantmentRows, type WarehouseEnchantment } from "./use-item-catalog"
import { WarehouseArtwork } from "./warehouse-artwork"
import { WarehouseEntryLink } from "./warehouse-entry-link"
import { EmptyGroup } from "./warehouse-parts"
import { romanTier } from "../../lib/tier-names"
import {
  warehouseName,
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseEntry,
  type WarehouseGroup,
} from "../../lib/warehouse-types"
import { WikiTip } from "../../components/wiki-tip"

function EnchantmentNode({
  entry,
  selected,
  onOpen,
}: {
  entry: WarehouseEnchantment
  selected: boolean
  onOpen: (entry: WarehouseEntry, element: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const name = warehouseName(entry, locale)
  const summary = warehouseText(entry.content.translations, locale)?.summary
  // A name or a note cut short to fit the card is given whole on the Wiki's tip card.
  return (
    <WikiTip cut title={name} line={summary || undefined}>
      <WarehouseEntryLink
        kind="enchantments"
        entry={entry}
        selected={selected}
        onOpen={onOpen}
        className="wiki-enchantment-node"
        style={{ gridColumn: enchantmentColumn(entry.content.position) ?? undefined }}
        aria-label={wikiText(locale, `Xem ${name}`, `View ${name}`)}
      >
        <WarehouseArtwork entry={entry} kind="enchantments" />
        <span>
          <strong data-cut="">{name}</strong>
          {summary && <small data-cut="">{summary}</small>}
        </span>
      </WarehouseEntryLink>
    </WikiTip>
  )
}

/** Each branch as the game draws it: three tiers, and in a tier the enchantments a player chooses between. */
export function EnchantmentCatalog({
  entries,
  groups,
  group,
  selectedId,
  onSelect,
}: {
  entries: PublishedWarehouseRecord[]
  groups: WarehouseGroup[]
  group: string
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const rows = enchantmentRows(entries, group, groups, locale)
  const branches = [...new Set(rows.map((entry) => entry.content.branchCode))]
  if (!rows.length) return <EmptyGroup />
  return (
    <div className="wiki-enchantments" data-single={branches.length === 1 || undefined}>
      {branches.map((code) => {
        const branch = groups.find((candidate) => candidate.code === code)
        const text = branch && warehouseText(branch.translations, locale)
        const name = text?.name || code
        const icon = branch?.icon?.currentVersion?.url
        const members = rows.filter((entry) => entry.content.branchCode === code)
        const tiers = [...new Set(members.map((entry) => entry.content.tier))]
        return (
          <section
            key={code}
            className="wiki-enchantment-branch"
            aria-label={name}
            style={
              { "--branch-color": enchantmentBranchColor({ code, color: branch?.color ?? null }) } as CSSProperties
            }
          >
            <header>
              {icon && <WikiImage className="wiki-enchantment-branch-art" src={icon} alt="" width="44" height="44" />}
              <div>
                <h2>
                  {name}
                  <small>{members.length}</small>
                </h2>
                {text?.description && <p>{text.description}</p>}
              </div>
            </header>
            {tiers.map((tier) => {
              const nodes = members.filter((entry) => entry.content.tier === tier)
              const label = `${wikiText(locale, "Cấp", "Tier")} ${romanTier(tier)}`
              return (
                <div key={tier} className="wiki-enchantment-tier" role="group" aria-label={label}>
                  <WikiTip title={label}>
                    <span aria-hidden="true">{romanTier(tier)}</span>
                  </WikiTip>
                  {/* Three places in every tier, each enchantment in its own, so the columns line up down the branch. */}
                  <div>
                    {nodes.map((entry) => (
                      <EnchantmentNode
                        key={entry.id}
                        entry={entry}
                        selected={entry.id === selectedId}
                        onOpen={onSelect}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
