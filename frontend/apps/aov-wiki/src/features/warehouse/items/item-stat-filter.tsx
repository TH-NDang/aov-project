import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { useWikiText } from "../../../context/wiki-context"
import type { ItemCatalogView } from "../use-item-catalog"
import "./item-stat-filter.css"

/**
 * The stats to filter on, open on top of the shelves they narrow: every stat the group gives with its mark and its
 * name, in columns, on a phone as on a wide screen. A press keeps the items that give it, the ones that give the most
 * first; another narrows them further.
 */
export function ItemStatFilter({ view }: { view: ItemCatalogView }) {
  const text = useWikiText()
  const offered = ITEM_STAT_FILTERS.filter(({ key }) => view.offered.has(key) || view.stats.includes(key))
  if (!offered.length) return null
  const name = text("Lọc theo chỉ số", "Filter by stat")
  return (
    <section className="wiki-item-stat-filter" aria-label={name}>
      <h3>
        {name}
        {view.stats.length > 0 && (
          <button type="button" onClick={() => view.setStats([])}>
            {text("Bỏ lọc", "Clear filters")}
          </button>
        )}
      </h3>
      <div role="group" aria-label={name}>
        {offered.map(({ key, vi, en, icon }) => {
          const Icon = gameplayIcons[icon]
          const pressed = view.stats.includes(key)
          return (
            <button
              key={key}
              type="button"
              aria-pressed={pressed}
              disabled={!pressed && !view.counts[key]}
              onClick={() => view.setStats(pressed ? view.stats.filter((stat) => stat !== key) : [...view.stats, key])}
            >
              <Icon size={16} />
              <span>{text(vi, en)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
