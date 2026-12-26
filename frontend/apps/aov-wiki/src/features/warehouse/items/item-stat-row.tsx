import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { useWikiText } from "../../../context/wiki-context"
import type { ItemCatalogView } from "../use-item-catalog"
import "./item-stat-row.css"

/** The row's place while the page's code arrives. */
export function ItemStatRowWaiting() {
  return <div className="wiki-item-stat-row" aria-hidden="true" />
}

/**
 * The stats to filter on, under the shop groups. A press keeps the items that give it, the ones that give the most
 * first; another narrows them further. A wide screen names the stats the group gives; a phone shows every mark at once,
 * the ones nothing gives unlit in their place, and the shelves then name the stat chosen.
 */
export function ItemStatRow({ view }: { view: ItemCatalogView }) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const offered = wide
    ? ITEM_STAT_FILTERS.filter(({ key }) => view.offered.has(key) || view.stats.includes(key))
    : ITEM_STAT_FILTERS
  return (
    <div className="wiki-item-stat-row" role="group" aria-label={text("Lọc theo chỉ số", "Filter by stat")}>
      {offered.map(({ key, vi, en, icon }) => {
        const Icon = gameplayIcons[icon]
        const pressed = view.stats.includes(key)
        return (
          <button
            key={key}
            type="button"
            aria-label={text(vi, en)}
            aria-pressed={pressed}
            disabled={!pressed && !view.counts[key]}
            onClick={() => view.setStats(pressed ? view.stats.filter((stat) => stat !== key) : [...view.stats, key])}
          >
            <Icon size={wide ? 14 : 18} />
            {wide && text(vi, en)}
          </button>
        )
      })}
    </div>
  )
}
