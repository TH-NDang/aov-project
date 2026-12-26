import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { useWikiText } from "../../../context/wiki-context"
import type { ItemCatalogView } from "../use-item-catalog"
import "./item-stat-filter.css"

/**
 * The stats to filter the shop on, open above its groups: every stat with its mark and its name, on a phone as on a
 * wide screen. A press lights the items that give it, in every group, whose tabs then count what is left; another
 * narrows them further. The stats and their places never change, so nothing under them moves.
 */
export function ItemStatFilter({
  view,
  loading,
}: {
  view: ItemCatalogView
  /** The items are still on their way, so what each stat would leave is not known yet. */
  loading: boolean
}) {
  const text = useWikiText()
  const name = text("Lọc theo chỉ số", "Filter by stat")
  return (
    <section className="wiki-item-stat-filter" aria-label={name}>
      <div>
        <h2>{name}</h2>
        {view.stats.length > 0 && (
          <button type="button" onClick={() => view.setStats([])}>
            {text("Bỏ lọc", "Clear filters")}
          </button>
        )}
        <div role="group" aria-label={name}>
          {ITEM_STAT_FILTERS.map(({ key, vi, en, icon }) => {
            const Icon = gameplayIcons[icon]
            const pressed = view.stats.includes(key)
            return (
              <button
                key={key}
                type="button"
                aria-pressed={pressed}
                disabled={!loading && !pressed && !view.counts[key]}
                onClick={() =>
                  view.setStats(pressed ? view.stats.filter((stat) => stat !== key) : [...view.stats, key])
                }
              >
                <Icon size={16} />
                <span>{text(vi, en)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
