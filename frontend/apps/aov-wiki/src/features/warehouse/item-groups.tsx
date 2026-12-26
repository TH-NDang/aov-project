import type { CSSProperties } from "react"
import { ItemCategoryArtwork, itemCategoryTone } from "@aov/ui/components/item-category-icons"
import { itemMatchesCategory } from "@aov/ui/lib/item-layout"
import { GlideMark } from "../../components/glide-mark"
import { SlideRow } from "../../components/slide-row"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { warehouseText, type WarehouseGroup } from "../../lib/warehouse-types"
import type { ItemCatalogView } from "./use-item-catalog"
import "./item-groups.css"

/**
 * The shop's groups as tabs over the shelves, which always show one of them. On a wide screen each is its picture, name
 * and how many items it holds; on a phone all six stand side by side, the picture over the name, each one tap away.
 * While a stat filter is on, the counts are what it leaves and a group it leaves nothing in steps back.
 */
export function ItemGroups({
  view,
  groups,
  onChoose,
  loading,
}: {
  view: ItemCatalogView
  groups: readonly WarehouseGroup[]
  onChoose: (code: string) => void
  /** The items are still on their way: the tabs show without counts instead of counting nothing. */
  loading: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (
    <SlideRow
      className="wiki-item-groups"
      chosen={view.category}
      row={{
        className: "wiki-item-groups-row",
        role: "group",
        "aria-label": text("Nhóm trang bị", "Equipment category"),
        "data-filtered": view.stats.length ? "" : undefined,
      }}
    >
      <GlideMark className="wiki-item-groups-mark" chosen={view.category} tone={itemCategoryTone(view.category)} />
      {groups.map((group) => {
        const icon = group.icon?.currentVersion?.url
        const chosen = view.category === group.code
        const count = view.visible.filter((entry) => itemMatchesCategory(entry, group.code)).length
        return (
          <button
            key={group.code}
            type="button"
            className="wiki-item-group"
            aria-pressed={chosen}
            data-empty={(!loading && !count && !chosen) || undefined}
            style={{ "--group-tone": itemCategoryTone(group.code) } as CSSProperties}
            onClick={() => {
              if (!chosen) onChoose(group.code)
            }}
          >
            {/* One tile for the uploaded picture and the drawn fallback alike. */}
            <span className="wiki-item-group-tile">
              {icon ? (
                <WikiImage src={icon} alt="" width="22" height="22" />
              ) : (
                <ItemCategoryArtwork code={group.code} size={22} />
              )}
            </span>
            <span className="wiki-item-group-name">
              {warehouseText(group.translations, locale)?.name || group.code}
            </span>
            {!loading && <small>{count}</small>}
          </button>
        )
      })}
    </SlideRow>
  )
}

/** The tabs' place while the groups load, as tall as the tabs. */
export function ItemGroupsWaiting() {
  return <div className="wiki-item-groups" data-waiting="" aria-hidden="true" />
}
