import "./warehouse-page.css"
import { useParams, useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { useMediaQuery } from "../../lib/use-media-query"
import { NARROW_ITEM_LAYOUT, preferredItemLayout, type ItemLayout } from "@aov/ui/lib/item-layout"
import { warehouseKind, type WarehouseKind } from "../../lib/warehouse-types"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { WarehouseHeading } from "./warehouse-heading"

/** How many placeholders stand in for each catalog, close to what its first screen holds. */
const PLACEHOLDERS: Record<WarehouseKind, number> = { items: 15, enchantments: 4, arcana: 18, spells: 9 }

/**
 * The catalog's place while it loads, in the grid its entries will take: the board's three columns under its hint
 * line, or the list and the arcana under the heading of their first group. On a wide screen the items' first line
 * holds their tools.
 */
export function WarehouseSkeleton({ kind, layout }: { kind: WarehouseKind; layout: ItemLayout }) {
  const { locale } = useWikiContext()
  const itemLayout = kind === "items" ? layout : undefined
  const heading = kind === "arcana" || itemLayout === "list"
  const wide = usePageLayout() === "wide"
  const tools = kind === "items" && wide
  return (
    <div
      className="wiki-warehouse-skeleton"
      data-kind={kind}
      data-layout={itemLayout}
      data-tools={tools || undefined}
      aria-label={wikiText(locale, "Đang tải kho trang bị", "Loading armory")}
      role="status"
    >
      {tools && <span className="wiki-warehouse-skeleton-tools wiki-skeleton" aria-hidden="true" />}
      {heading && <span className="wiki-warehouse-skeleton-heading wiki-skeleton" aria-hidden="true" />}
      {Array.from({ length: PLACEHOLDERS[kind] }, (_, index) => (
        <span className="wiki-skeleton" key={index} aria-hidden="true" />
      ))}
    </div>
  )
}

/** Shown while the page's code arrives: the head, the filters and the catalog each already in place. */
export function WarehouseRouteLoading() {
  const kind = warehouseKind(useParams().tab ?? null)
  const [params] = useSearchParams()
  const layout = preferredItemLayout(params.get("layout"), useMediaQuery(NARROW_ITEM_LAYOUT))
  const wide = usePageLayout() === "wide"
  const { locale } = useWikiContext()
  return (
    <div className={`wiki-warehouse-page wiki-warehouse-${kind}`} aria-busy="true">
      {/* The head's own scene without its pictures, the size the page's head will take. */}
      <WarehouseHeading kind={kind} title={wikiText(locale, ...SECTION_NAMES[kind]!)} />
      <div className="wiki-warehouse-controls">
        {/* What each catalog has above it: the item tabs on a wide screen (their tools wait on the catalog's first
            line), the arcana colors with the stat filter at their end; on a phone the tools first, then the line of
            the groups or branches. */}
        {kind === "items" && wide && <div className="wiki-warehouse-tabs-skeleton" />}
        {(kind === "arcana" || (kind === "items" && !wide)) && (
          <div className="wiki-warehouse-toolbar">
            {wide ? (
              <div className="wiki-warehouse-toolbar-end">
                <span className="wiki-warehouse-tool-skeleton wiki-skeleton" />
              </div>
            ) : (
              <span className="wiki-warehouse-tool-skeleton wiki-skeleton" />
            )}
          </div>
        )}
        {(kind === "enchantments" || (kind === "items" && !wide)) && <div className="wiki-warehouse-subbar" />}
      </div>
      <div className="wiki-warehouse-main">
        <WarehouseSkeleton kind={kind} layout={layout} />
      </div>
    </div>
  )
}
