import { useState, type ReactNode } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ITEM_STAT_FILTERS, type ItemStatFilterDefinition } from "@aov/ui/lib/item-description"
import { SlideRow } from "../../../components/slide-row"
import { WikiFilterGroup, WikiFilterSheet } from "../../../components/wiki-filter-bar"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import type { ItemCatalogView } from "../use-item-catalog"
import "./item-stat-filter.css"

/** The stats as the phone's sheet sorts them, an even number to a group so that its lines of two are full. */
const SHEET_GROUPS: readonly { name: readonly [string, string]; keys: readonly string[] }[] = [
  { name: ["Tấn công", "Attack"], keys: ["physical", "magic", "attack-speed", "crit", "pierce", "cooldown"] },
  { name: ["Sống sót", "Survival"], keys: ["health", "armor", "magic-defense", "lifesteal"] },
  { name: ["Khác", "Other"], keys: ["movement", "mana"] },
]

/**
 * The phone's filter: one line of stats that a finger slides, and at its end the way to a sheet of all of them, each
 * with how many items it would leave.
 */
function StatLine({
  view,
  name,
  stat,
}: {
  view: ItemCatalogView
  name: string
  stat: (filter: ItemStatFilterDefinition, count?: boolean) => ReactNode
}) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  // The line comes to its first chosen stat when it opens with one, and each time the sheet closes; while it is used it
  // stays where the finger left it.
  const [closed, setClosed] = useState(0)
  const chosen = view.stats.length
  return (
    <section className="wiki-item-stat-line" aria-label={name}>
      <SlideRow
        className="wiki-item-stat-line-slide"
        chosen={closed}
        row={{ className: "wiki-item-stat-line-row", role: "group", "aria-label": name }}
      >
        {ITEM_STAT_FILTERS.map((filter) => stat(filter))}
      </SlideRow>
      <button
        type="button"
        className="wiki-item-stat-line-all"
        aria-label={
          chosen ? text(`Mọi chỉ số, đang lọc ${chosen}`, `All stats, ${chosen} on`) : text("Mọi chỉ số", "All stats")
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        data-filtering={chosen ? "" : undefined}
        onClick={() => setOpen(true)}
      >
        <WikiIcon name="settings" size={18} />
        {chosen > 0 && <span className="wiki-item-stat-line-count">{chosen}</span>}
      </button>
      <WikiFilterSheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setClosed((times) => times + 1)
        }}
        title={name}
        onClear={() => view.setStats([])}
        canClear={chosen > 0}
        show={text(`Xem ${view.visible.length} món`, `Show ${view.visible.length} items`)}
      >
        <div className="wiki-item-stat-sheet">
          {SHEET_GROUPS.map(({ name: [vi, en], keys }) => (
            <WikiFilterGroup key={en} label={text(vi, en)}>
              <div className="wiki-item-stat-sheet-row">
                {keys
                  .flatMap((key) => ITEM_STAT_FILTERS.filter((filter) => filter.key === key))
                  .map((filter) => stat(filter, true))}
              </div>
            </WikiFilterGroup>
          ))}
        </div>
      </WikiFilterSheet>
    </section>
  )
}

/**
 * The stats to filter the shop on, open above its groups, each with its mark and its name: in columns on a wide screen,
 * on a phone in one line. A press lights the items that give the stat, in every group, whose tabs then count what is
 * left; another narrows them further. The stats and their places never change, so nothing under them moves.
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
  const stat = ({ key, vi, en, icon }: ItemStatFilterDefinition, count = false) => {
    const Icon = gameplayIcons[icon]
    const pressed = view.stats.includes(key)
    return (
      <button
        key={key}
        type="button"
        aria-pressed={pressed}
        disabled={!loading && !pressed && !view.counts[key]}
        onClick={() => view.setStats(pressed ? view.stats.filter((each) => each !== key) : [...view.stats, key])}
      >
        <Icon size={16} />
        <span>{text(vi, en)}</span>
        {count && !loading && <small>{view.counts[key] ?? 0}</small>}
      </button>
    )
  }
  if (compact) return <StatLine view={view} name={name} stat={stat} />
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
          {ITEM_STAT_FILTERS.map((filter) => stat(filter))}
        </div>
      </div>
    </section>
  )
}
