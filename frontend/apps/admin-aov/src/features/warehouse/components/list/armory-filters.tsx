import { useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import { FilterChoices, FilterPopover } from "@/components/filter-popover"
import type { Armory } from "../../api/use-armory"
import { readArmoryFilter, statOptions } from "../../model/armory-filter"
import { armoryLink } from "../../model/armory-location"

const TIERS: Record<"items" | "arcana", [string, string][]> = {
  items: [
    ["3", "Cấp 3"],
    ["2", "Cấp 2"],
    ["1", "Cấp 1"],
  ],
  arcana: [
    ["3", "Bậc III"],
    ["2", "Bậc II"],
    ["1", "Bậc I"],
  ],
}

/** Narrows items and arcana by tier and by the stats they give. */
export function ArmoryFilters({ kind, armory }: { kind: "items" | "arcana"; armory: Armory }) {
  const [params, setParams] = useSearchParams()
  const { tier, stats } = readArmoryFilter(params)
  const update = (patch: Record<string, string>) =>
    setParams((now) => armoryLink(now, patch), { replace: true, preventScrollReset: true })
  const options = statOptions(
    kind,
    armory.rows.map((row) => row.entry),
    armory.locale,
  )
  return (
    <FilterPopover count={Number(!!tier) + stats.length} onClear={() => update({ tier: "", stats: "" })}>
      <FilterChoices label="Cấp" options={TIERS[kind]} value={tier} onChange={(next) => update({ tier: next })} />
      {options.length > 0 && (
        <fieldset>
          <legend className="type-label mb-2">Có đủ các chỉ số</legend>
          <div className="flex flex-wrap gap-2">
            {options.map(({ key, label }) => {
              const active = stats.includes(key)
              return (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant={active ? "secondary" : "outline"}
                  aria-pressed={active}
                  onClick={() =>
                    update({ stats: (active ? stats.filter((stat) => stat !== key) : [...stats, key]).join(",") })
                  }
                >
                  {label}
                </Button>
              )
            })}
          </div>
        </fieldset>
      )}
    </FilterPopover>
  )
}
