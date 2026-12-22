import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import type { CSSProperties } from "react"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { enchantmentColumn } from "@aov/ui/lib/warehouse-content"
import { enchantmentRows, type WarehouseEnchantment } from "./use-item-catalog"
import { WarehouseArtwork } from "./warehouse-artwork"
import { WarehouseEntryLink } from "./warehouse-entry-link"
import { EmptyGroup, romanTier } from "./warehouse-parts"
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
        // On a phone a tier is three places in a row, each enchantment in the one the game gives it.
        style={{ "--wiki-place": enchantmentColumn(entry.content.position) ?? undefined } as CSSProperties}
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

/**
 * The branches side by side, each a column of its three tiers, and in a tier the enchantments a player chooses between.
 * Who a branch suits is written only once it is read on its own.
 */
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
  const single = branches.length === 1
  if (!rows.length) return <EmptyGroup />
  return (
    <div className="wiki-enchantments" data-single={single || undefined}>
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
              {icon && <WikiImage className="wiki-enchantment-branch-art" src={icon} alt="" width="56" height="56" />}
              <div>
                <h2>
                  {name}
                  <small>{members.length}</small>
                </h2>
                {single && text?.description && <p>{text.description}</p>}
              </div>
            </header>
            {tiers.map((tier) => {
              const nodes = members.filter((entry) => entry.content.tier === tier)
              const word = wikiText(locale, "Cấp", "Tier")
              const label = `${word} ${romanTier(tier)}`
              return (
                <div
                  key={tier}
                  className="wiki-enchantment-tier"
                  role="group"
                  aria-label={label}
                  style={{ "--wiki-tier": tier } as CSSProperties}
                >
                  {/* A phone keeps the numeral alone. */}
                  <span aria-hidden="true">
                    <span>{word} </span>
                    {romanTier(tier)}
                  </span>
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
