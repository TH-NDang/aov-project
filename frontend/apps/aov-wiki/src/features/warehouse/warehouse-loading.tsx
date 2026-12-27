import "./warehouse-page.css"
import { useParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiFilterBar, WikiFilterBarWaiting } from "../../components/wiki-filter-bar"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { warehouseKind, type WarehouseKind } from "../../lib/warehouse-types"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { ItemGroupsWaiting } from "./item-groups"
import { VersionHead } from "../../components/version-head"
import { WarehouseHeading } from "./warehouse-heading"

/** How many placeholders stand in for each catalog, close to what its first screen holds. */
const PLACEHOLDERS: Record<WarehouseKind, number> = { items: 15, enchantments: 4, arcana: 18, spells: 9 }

/**
 * The catalog's place while it loads, in the grid its entries will take: the item board's three columns under its first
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

/** The place of an item's detail beside the board, where it stands from the start. */
export function ItemDetailWaiting() {
  return (
    <div className="wiki-warehouse-detail wiki-warehouse-panel wiki-item-detail-waiting" aria-hidden="true">
      <span className="wiki-skeleton" />
      <span className="wiki-skeleton" />
      <span className="wiki-skeleton" />
    </div>
  )
}

/** What stands above each catalog while the page's code arrives, as tall as the filters that will take its place. */
function ControlsWaiting({ kind }: { kind: WarehouseKind }) {
  const { locale } = useWikiContext()
  const wide = usePageLayout() === "wide"
  if (!wide && kind === "items")
    return (
      <>
        <div className="wiki-item-stat-filter-waiting wiki-skeleton" />
        <WikiFilterBar label={wikiText(locale, "Lọc trang bị", "Filter equipment")}>
          <ItemGroupsWaiting />
        </WikiFilterBar>
      </>
    )
  if (!wide && kind === "arcana") return <WikiFilterBarWaiting fields={2} />
  // On a wide screen the arcana's filters stand on the head's line; the talents have none.
  if (kind === "arcana" || kind === "spells") return null
  return (
    <div className="wiki-warehouse-controls">
      {kind === "items" ? (
        <>
          <div className="wiki-item-stat-filter-waiting wiki-skeleton" />
          <div className="wiki-item-controls-line">
            <ItemGroupsWaiting />
          </div>
        </>
      ) : (
        <div className="wiki-warehouse-subbar" />
      )}
    </div>
  )
}

/** Shown while the page's code arrives: the head, the filters and the catalog each already in place. */
export function WarehouseRouteLoading() {
  const kind = warehouseKind(useParams().tab ?? null)
  const { locale } = useWikiContext()
  const wide = usePageLayout() === "wide"
  return (
    <div className={`wiki-warehouse-page wiki-warehouse-${kind}`} aria-busy="true">
      {wide ? <WarehouseHeading title={wikiText(locale, ...SECTION_NAMES[kind]!)} /> : <VersionHead />}
      <ControlsWaiting kind={kind} />
      <div className="wiki-warehouse-body" data-detail={wide && kind === "items" ? kind : undefined}>
        <div className="wiki-warehouse-main">
          <WarehouseSkeleton kind={kind} />
        </div>
        {wide && kind === "items" && <ItemDetailWaiting />}
      </div>
    </div>
  )
}
