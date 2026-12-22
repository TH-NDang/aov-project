import "./warehouse-page.css"
import { useParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiFilterBar, WikiFilterBarWaiting } from "../../components/wiki-filter-bar"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { warehouseKind, type WarehouseKind } from "../../lib/warehouse-types"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { ItemGroupsWaiting } from "./item-groups"
import { WarehouseHeading } from "./warehouse-heading"

/** How many placeholders stand in for each catalog, close to what its first screen holds. */
const PLACEHOLDERS: Record<WarehouseKind, number> = { items: 15, enchantments: 4, arcana: 18, spells: 9 }

/**
 * The catalog's place while it loads, in the grid its entries will take: the item board's three columns under its hint
 * line, or the arcana under the heading of their first group.
 */
export function WarehouseSkeleton({ kind }: { kind: WarehouseKind }) {
  const { locale } = useWikiContext()
  return (
    <div
      className="wiki-warehouse-skeleton"
      data-kind={kind}
      aria-label={wikiText(locale, "Đang tải kho trang bị", "Loading armory")}
      role="status"
    >
      {kind === "arcana" && <span className="wiki-warehouse-skeleton-heading wiki-skeleton" aria-hidden="true" />}
      {Array.from({ length: PLACEHOLDERS[kind] }, (_, index) => (
        <span className="wiki-skeleton" key={index} aria-hidden="true" />
      ))}
    </div>
  )
}

/** What stands above each catalog while the page's code arrives, as tall as the filters that will take its place. */
function ControlsWaiting({ kind }: { kind: WarehouseKind }) {
  const { locale } = useWikiContext()
  const wide = usePageLayout() === "wide"
  if (!wide && kind === "items")
    return (
      <WikiFilterBar label={wikiText(locale, "Lọc trang bị", "Filter equipment")}>
        <ItemGroupsWaiting />
      </WikiFilterBar>
    )
  if (!wide && kind === "arcana") return <WikiFilterBarWaiting fields={2} />
  return (
    <div className="wiki-warehouse-controls">
      {kind === "items" && (
        <div className="wiki-item-controls-line">
          <ItemGroupsWaiting />
        </div>
      )}
      {kind === "arcana" && (
        <div className="wiki-warehouse-toolbar">
          <div className="wiki-warehouse-toolbar-end">
            <span className="wiki-warehouse-tool-skeleton wiki-skeleton" />
          </div>
        </div>
      )}
      {kind === "enchantments" && <div className="wiki-warehouse-subbar" />}
    </div>
  )
}

/** Shown while the page's code arrives: the head, the filters and the catalog each already in place. */
export function WarehouseRouteLoading() {
  const kind = warehouseKind(useParams().tab ?? null)
  const { locale } = useWikiContext()
  return (
    <div className={`wiki-warehouse-page wiki-warehouse-${kind}`} aria-busy="true">
      {/* The head's own scene without its pictures, the size the page's head will take. */}
      <WarehouseHeading kind={kind} title={wikiText(locale, ...SECTION_NAMES[kind]!)} />
      <ControlsWaiting kind={kind} />
      <div className="wiki-warehouse-main">
        <WarehouseSkeleton kind={kind} />
      </div>
    </div>
  )
}
