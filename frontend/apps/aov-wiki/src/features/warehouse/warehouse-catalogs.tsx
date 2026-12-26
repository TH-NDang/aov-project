import { ArcanaCatalog } from "./warehouse-arcana"
import { ItemBoard } from "./item-board"
import type { ItemCatalogView, WarehouseItem } from "./use-item-catalog"
import { EnchantmentCatalog } from "./warehouse-enchantments"
import { SpellCatalog } from "./warehouse-spells"
import type { PublishedWarehouseRecord, WarehouseEntry, WarehouseGroup, WarehouseKind } from "../../lib/warehouse-types"
import "./warehouse-catalogs.css"

interface CatalogProps {
  kind: WarehouseKind
  entries: PublishedWarehouseRecord[]
  groups: WarehouseGroup[]
  group: string
  params: URLSearchParams
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
  /** Puts the open entry away; left out where one always stands open beside the catalog. */
  onClear?: () => void
  onGroupChange: (group: string) => void
  /** Changes values kept in the address, such as the arcana filters. */
  onFilters: (changes: Record<string, string | null>) => void
  itemView: ItemCatalogView
}

export function WarehouseCatalog(props: CatalogProps) {
  const { kind, entries, group, groups, params, selectedId, onSelect, onClear, onGroupChange } = props
  if (kind === "spells")
    return <SpellCatalog entries={entries} params={params} selectedId={selectedId} onSelect={onSelect} />
  if (kind === "arcana")
    return (
      <ArcanaCatalog
        key={JSON.stringify([params.get("tier"), params.get("stats")])}
        entries={entries}
        group={group}
        params={params}
        selectedId={selectedId}
        onSelect={onSelect}
        onFilters={props.onFilters}
      />
    )
  if (kind === "enchantments")
    return (
      <EnchantmentCatalog entries={entries} groups={groups} group={group} selectedId={selectedId} onSelect={onSelect} />
    )
  return (
    <ItemBoard
      items={entries.filter((entry): entry is WarehouseItem => entry.kind === "items")}
      groups={groups}
      view={props.itemView}
      selectedId={selectedId}
      onSelect={onSelect}
      onClear={onClear}
      onGroupChange={onGroupChange}
    />
  )
}
