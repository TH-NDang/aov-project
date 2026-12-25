import { AlertTriangle } from "lucide-react"
import { useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { FilterPopover } from "@/components/filter-popover"
import { POSITIONS, ROLES, type Position } from "@/lib/hero-types"
import { patchHeroLocation, readHeroListLocation } from "../../model/hero-location"

/** Narrows the heroes by role, by lane, and to those with a warning left from their import. */
export function HeroListFilters() {
  const [params, setParams] = useSearchParams()
  const { roles, positions, warnings } = readHeroListLocation(params)
  const update = (patch: Record<string, string>) =>
    setParams((now) => patchHeroLocation(now, patch), { replace: true, preventScrollReset: true })
  const options = (key: "role" | "position", labels: Record<string, string>, chosen: readonly string[]) =>
    Object.entries(labels).map(([value, label]) => {
      const active = chosen.includes(value)
      return (
        <Button
          key={value}
          type="button"
          size="sm"
          variant={active ? "secondary" : "outline"}
          aria-pressed={active}
          onClick={() =>
            update({ [key]: (active ? chosen.filter((item) => item !== value) : [...chosen, value]).join(",") })
          }
        >
          {key === "position" && <HeroLaneIcon lane={value as Position} />} {label}
        </Button>
      )
    })
  return (
    <FilterPopover
      label="Lọc tướng"
      count={roles.length + positions.length + Number(warnings)}
      onClear={() => update({ role: "", position: "", hasWarnings: "" })}
    >
      <fieldset>
        <legend className="type-label mb-2">Vai trò</legend>
        <div className="flex flex-wrap gap-2">{options("role", ROLES, roles)}</div>
      </fieldset>
      <fieldset>
        <legend className="type-label mb-2">Đường</legend>
        <div className="flex flex-wrap gap-2">{options("position", POSITIONS, positions)}</div>
      </fieldset>
      <label className="type-body flex min-h-9 cursor-pointer items-center gap-2">
        <Checkbox
          checked={warnings}
          onCheckedChange={(checked) => update({ hasWarnings: checked === true ? "true" : "" })}
        />
        <AlertTriangle aria-hidden className="size-4 text-(--aov-warning)" /> Còn cảnh báo chưa đối chiếu
      </label>
    </FilterPopover>
  )
}
