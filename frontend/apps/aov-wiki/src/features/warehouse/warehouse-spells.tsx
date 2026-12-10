import { useState, type CSSProperties } from "react"
import { spellChargesText, spellCooldownText, spellKeepsCharges, spellSummary } from "@aov/ui/lib/spell-text"
import { WikiIcon } from "../../components/wiki-icon"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { isRetiredSpell, spellRows, type WarehouseSpell } from "./use-item-catalog"
import { WarehouseArtwork } from "./warehouse-artwork"
import { WarehouseEntryLink } from "./warehouse-entry-link"
import { fillStyle } from "@aov/ui/lib/fill-grid"
import { EmptyGroup, FoldedGroup } from "./warehouse-parts"
import {
  warehouseName,
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseEntry,
} from "../../lib/warehouse-types"

/** The charges a talent keeps, one gilded pip each, as the game shows them stacked by its icon. */
export function SpellChargePips({ count }: { count: number }) {
  return (
    <span className="wiki-spell-pips" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  )
}

function SpellCard({
  entry,
  selected,
  onOpen,
}: {
  entry: WarehouseSpell
  selected: boolean
  onOpen: (entry: WarehouseEntry, element: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const { content } = entry
  const name = warehouseName(entry, locale)
  const text = warehouseText(content.translations, locale)
  const description = spellSummary(text?.description || text?.summary, content.cooldownSeconds)
  const state = content.states.find((candidate) => candidate.key === content.defaultStateKey) ?? content.states[0]
  const charges = spellChargesText(content, locale)
  return (
    <WarehouseEntryLink
      kind="spells"
      entry={entry}
      selected={selected}
      onOpen={onOpen}
      className="wiki-spell-card"
      data-spell-card={entry.id}
      aria-label={wikiText(locale, `Xem ${name}`, `View ${name}`)}
    >
      <WarehouseArtwork entry={entry} kind="spells" assetId={state?.iconAssetId ?? content.iconAssetId} />
      <span className="wiki-spell-card-text">
        <strong>{name}</strong>
        <MetaFacts
          className="wiki-spell-card-meta"
          facts={[
            {
              key: "cooldown",
              label: wikiText(locale, "Hồi chiêu", "Cooldown"),
              icon: <WikiIcon name="clock" size={14} />,
              // With charges, the cooldown is only the pause between two casts.
              value: `${spellCooldownText(content.cooldownSeconds, locale)}${spellKeepsCharges(content) ? wikiText(locale, " giữa hai lần dùng", " between casts") : ""}`,
            },
            content.states.length > 1 && {
              key: "forms",
              icon: <WikiIcon name="switch" size={14} />,
              value: wikiText(locale, `${content.states.length} dạng`, `${content.states.length} forms`),
            },
            content.availability === "REMOVED" && {
              key: "removed",
              tone: "bad",
              value: wikiText(locale, "Đã gỡ", "Retired"),
            },
          ]}
        />
        {charges && content.maxCharges && (
          <span className="wiki-spell-card-charges">
            <SpellChargePips count={content.maxCharges} />
            {charges}
          </span>
        )}
        {description && <span className="wiki-spell-card-description">{description}</span>}
      </span>
    </WarehouseEntryLink>
  )
}

/** All talents with what they do in view; the ones no longer in the game wait in a folded group. */
export function SpellCatalog({
  entries,
  params,
  searching,
  selectedId,
  onSelect,
}: {
  /** Entries left by the page search. */
  entries: PublishedWarehouseRecord[]
  params: URLSearchParams
  searching: boolean
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const rows = spellRows(entries, locale)
  const current = rows.filter((entry) => !isRetiredSpell(entry))
  const retired = rows.filter(isRetiredSpell)
  // What the reader chose by hand; untouched, the group opens for a search, an old link to it or an open entry.
  const [chosen, setChosen] = useState<boolean | null>(null)
  const open =
    chosen ??
    (searching ||
      !current.length ||
      params.get("availability") === "REMOVED" ||
      retired.some((entry) => entry.id === selectedId))
  const grid = (list: WarehouseSpell[]) => (
    <div className="wiki-spell-grid" style={fillStyle(list.length) as CSSProperties}>
      {list.map((entry) => (
        <SpellCard key={entry.id} entry={entry} selected={entry.id === selectedId} onOpen={onSelect} />
      ))}
    </div>
  )
  if (!rows.length) return <EmptyGroup />
  return (
    <div className="wiki-spells">
      {current.length > 0 && grid(current)}
      {retired.length > 0 && (
        <FoldedGroup
          title={wikiText(locale, "Phụ trợ cũ", "Archived talents")}
          count={retired.length}
          open={open}
          onToggle={() => setChosen(!open)}
        >
          {grid(retired)}
        </FoldedGroup>
      )}
    </div>
  )
}
