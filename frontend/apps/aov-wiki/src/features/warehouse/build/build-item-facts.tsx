import type { ReactNode } from "react"
import { useWikiContext } from "../../../context/wiki-context"
import { warehouseStatLabel, warehouseStatValue, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import "./build-item-facts.css"

/** An item's own stats on one line, "+110 Armor", and after them what the caller adds. */
export function ItemStats({ entry, children }: { entry: WarehouseItem; children?: ReactNode }) {
  const { locale } = useWikiContext()
  const copy = warehouseText(entry.content.translations, locale)
  const stats = entry.content.stats ?? []
  if (!stats.length && !children) return null
  return (
    <span className="wiki-build-item-facts">
      {stats.map((stat) => (
        <span key={`${stat.key}|${stat.unit ?? ""}`}>
          <b>{warehouseStatValue(stat, locale)}</b> {warehouseStatLabel(stat.key, copy, locale)}
        </span>
      ))}
      {children}
    </span>
  )
}

/** The item's stats, then what its effects do in the few words of its summary, unless that only names a stat again. */
export function ItemFacts({ entry }: { entry: WarehouseItem }) {
  const { locale } = useWikiContext()
  const copy = warehouseText(entry.content.translations, locale)
  const said = (entry.content.stats ?? []).some(
    (stat) => warehouseStatLabel(stat.key, copy, locale).toLowerCase() === copy?.summary?.toLowerCase(),
  )
  return <ItemStats entry={entry}>{copy?.summary && !said && <span>{copy.summary}</span>}</ItemStats>
}
