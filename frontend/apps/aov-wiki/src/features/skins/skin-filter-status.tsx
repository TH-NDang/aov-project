import type { ReactNode } from "react"
import { SkinIcon } from "../../components/skin-icon"
import { useWikiText } from "../../context/wiki-context"
import type { TierOption } from "../../lib/skin-tiers"
import { FilterArt, type FilterOption } from "./skin-filters"
import { ObtainMark, TierMark, obtainName, tierName } from "./skin-tier-picker"
import type { FilterKey, SkinFilters } from "./use-skin-filters"

/**
 * Under the compact bar, once a filter is chosen: what the sheet's filters are set to, each a chip that clears it, with
 * how much they leave. The whole library needs no count here.
 */
export function SkinFilterStatus({
  filters,
  heroes,
  tiers,
  summary,
  ready,
  onFiltersCleared,
}: {
  filters: SkinFilters
  heroes: FilterOption[]
  tiers: TierOption[]
  summary: string
  /** The collection has loaded, so the count means something. */
  ready: boolean
  onFiltersCleared: () => void
}) {
  const text = useWikiText()
  const { hero, tier, obtain, hasFilters, update } = filters
  const chips: { key: FilterKey; mark: ReactNode; name: string }[] = []
  if (hero) {
    const option = heroes.find((entry) => entry.code === hero)
    chips.push({ key: "hero", mark: <FilterArt image={option?.image} />, name: option?.name ?? hero })
  }
  if (tier) {
    const option = tiers.find((entry) => entry.value === tier)
    chips.push({
      key: "tier",
      mark: option ? <TierMark option={option} size={20} /> : <SkinIcon name="skinTier" size={16} />,
      name: option ? tierName(option, text) : tier,
    })
  }
  if (obtain) chips.push({ key: "obtain", mark: <ObtainMark way={obtain} size={20} />, name: obtainName(obtain, text) })
  // Nothing to say until a filter is chosen; the version is in the head of the page.
  if (!hasFilters || !ready) return null
  return (
    <div className="wiki-skin-status">
      <div className="wiki-skin-result">
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            className="wiki-skin-chip"
            aria-label={`${text("Bỏ lọc", "Clear the filter")}: ${chip.name}`}
            onClick={() => {
              onFiltersCleared()
              update(chip.key, "")
            }}
          >
            {chip.mark}
            <span>{chip.name}</span>
            <SkinIcon name="close" size={14} />
          </button>
        ))}
        <span role="status" aria-live="polite">
          {summary}
        </span>
      </div>
    </div>
  )
}
