import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { SlideRow } from "../../../components/slide-row"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import type { ItemCatalogView } from "../use-item-catalog"
import "./item-stat-filter.css"

/**
 * The stats to filter the shop on, open above its groups, each with its mark and its name: in columns on a wide screen,
 * on a phone in one line that a finger slides. A press lights the items that give the stat, in every group, whose tabs
 * then count what is left; another narrows them further. The stats and their places never change, so nothing under them
 * moves.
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
  const compact = usePageLayout() === "compact"
  const name = text("Lọc theo chỉ số", "Filter by stat")
  const clear = () => view.setStats([])
  const stats = ITEM_STAT_FILTERS.map(({ key, vi, en, icon }) => {
    const Icon = gameplayIcons[icon]
    const pressed = view.stats.includes(key)
    return (
      <button
        key={key}
        type="button"
        aria-pressed={pressed}
        disabled={!loading && !pressed && !view.counts[key]}
        onClick={() => view.setStats(pressed ? view.stats.filter((stat) => stat !== key) : [...view.stats, key])}
      >
        <Icon size={16} />
        <span>{text(vi, en)}</span>
      </button>
    )
  })
  if (compact)
    return (
      <section className="wiki-item-stat-line" aria-label={name} data-filtering={view.stats.length ? "" : undefined}>
        {/* A link that filters opens with its first stat in view; after that the line stays where the finger left it. */}
        <SlideRow
          className="wiki-item-stat-line-slide"
          chosen=""
          row={{ className: "wiki-item-stat-line-row", role: "group", "aria-label": name }}
        >
          {stats}
        </SlideRow>
        {view.stats.length > 0 && (
          <button
            type="button"
            className="wiki-item-stat-line-clear"
            aria-label={text("Bỏ lọc", "Clear filters")}
            onClick={clear}
          >
            <WikiIcon name="close" size={16} />
          </button>
        )}
      </section>
    )
  return (
    <section className="wiki-item-stat-filter" aria-label={name}>
      <div>
        <h2>{name}</h2>
        {view.stats.length > 0 && (
          <button type="button" onClick={clear}>
            {text("Bỏ lọc", "Clear filters")}
          </button>
        )}
        <div role="group" aria-label={name}>
          {stats}
        </div>
      </div>
    </section>
  )
}
