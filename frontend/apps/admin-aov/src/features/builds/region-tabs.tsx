import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { marketName } from "@aov/ui/lib/locale-text"

/** Whose builds are read: one tab for each region there is a capture of, also while there is only one. */
export function RegionTabs({
  regions,
  region,
  onChange,
}: {
  regions: readonly string[]
  region: string | undefined
  onChange: (region: string) => void
}) {
  if (!regions.length) return null
  return (
    <FilterTabs label="Khu vực" className="bhs-scopes bhs-regions">
      {regions.map((code) => (
        <FilterTab key={code} active={code === region} onClick={() => code !== region && onChange(code)}>
          {marketName(code, "vi-VN")}
        </FilterTab>
      ))}
    </FilterTabs>
  )
}
