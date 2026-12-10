import { CalendarDays, GitCompareArrows, RotateCcw } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { type PublicationOverview } from "../../api/publication-overview"
import { NativeSelect } from "@/components/native-select"
import type { CatalogFilter } from "@/lib/catalog-scope"

/** What an option adds after its name, in brackets: "2026-11-17 (S4 2026, draft)". */
const aside = (parts: (string | null | undefined)[]) => {
  const shown = parts.filter(Boolean)
  return shown.length ? ` (${shown.join(", ")})` : ""
}
export function CatalogContext({
  data,
  value,
  onChange,
  filteredDescription,
  unfilteredDescription,
  seasonLabel = "Mùa có thay đổi",
  patchLabel = "Patch có thay đổi",
}: {
  data: PublicationOverview
  value: CatalogFilter
  onChange: (filter: CatalogFilter) => void
  filteredDescription?: string
  unfilteredDescription?: string
  seasonLabel?: string
  patchLabel?: string
}) {
  const allowed = value.seasonId
    ? new Set(data.variants.filter((v) => v.seasonId === value.seasonId).map((v) => v.id))
    : null
  const filtered = !!(value.seasonId || value.variantId)
  return (
    <section
      aria-label="Lọc thay đổi gameplay"
      className="grid items-end gap-3 rounded-xl border bg-muted/10 p-3 sm:grid-cols-[1fr_1fr_auto] sm:p-4"
    >
      <label className="grid gap-2 text-sm">
        <span className="flex items-center gap-2">
          <CalendarDays className="size-4 text-muted-foreground" />
          {seasonLabel}
        </span>
        <NativeSelect
          aria-label={seasonLabel}
          className="w-full"
          value={value.seasonId}
          onChange={(e) => onChange({ seasonId: e.target.value, variantId: "" })}
        >
          <option value="">Tất cả mùa</option>
          {data.seasons.map((s) => (
            <option key={s.id} value={s.id}>
              {s.displayName}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="grid gap-2 text-sm">
        <span className="flex items-center gap-2">
          <GitCompareArrows className="size-4 text-muted-foreground" />
          {patchLabel}
        </span>
        <NativeSelect
          aria-label={patchLabel}
          className="w-full"
          value={value.variantId}
          onChange={(e) => onChange({ ...value, variantId: e.target.value })}
        >
          <option value="">Tất cả patch</option>
          {data.variants
            .filter((v) => !allowed || allowed.has(v.id))
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.patchCode}
                {aside([
                  !value.seasonId && v.seasonId
                    ? data.seasons.find((season) => season.id === v.seasonId)?.displayName
                    : null,
                  data.rulesets.length > 1 ? data.rulesets.find((r) => r.id === v.rulesetId)?.code : null,
                  v.status === "DRAFT" ? "bản nháp" : null,
                ])}
              </option>
            ))}
        </NativeSelect>
      </label>
      <Button
        type="button"
        variant="outline"
        disabled={!filtered}
        className="w-full sm:w-auto"
        onClick={() => onChange({ seasonId: "", variantId: "" })}
      >
        <RotateCcw className="size-4" />
        Bỏ lọc
      </Button>
      <p role="status" className="text-xs leading-5 text-muted-foreground sm:col-span-3">
        {filtered
          ? (filteredDescription ??
            "Chỉ hiển thị tướng có thay đổi gameplay đã ghi nhận trong mùa hoặc patch đang chọn.")
          : (unfilteredDescription ?? "Hiển thị toàn bộ tướng và lần cập nhật gameplay gần nhất đã ghi nhận.")}
      </p>
    </section>
  )
}
