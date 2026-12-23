import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { NativeSelect } from "@/components/native-select"
import type { Variant } from "../../../publishing/api/publication-overview"

export const patchName = (code: string) => `Patch ${/^\d{4}-\d{2}-\d{2}$/.test(code) ? formatCalendarDate(code) : code}`

/** One of the released patches of a ruleset, the newest first. */
export function PatchSelect({
  label,
  empty,
  rulesetId,
  variants,
  value,
  disabled,
  className,
  onChange,
}: {
  label: string
  /** What no patch means here. */
  empty: string
  rulesetId: string
  variants: readonly Variant[]
  value: string | null
  disabled?: boolean
  className?: string
  onChange: (patchId: string | null) => void
}) {
  const released = variants
    .filter((variant) => variant.rulesetId === rulesetId && variant.status === "PUBLISHED")
    .sort((a, b) => b.rulesetOrdinal - a.rulesetOrdinal)
  return (
    <NativeSelect
      aria-label={label}
      className={className}
      value={value ?? ""}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">{empty}</option>
      {value && !released.some((variant) => variant.id === value) && <option value={value}>Patch đã chọn</option>}
      {released.map((variant) => (
        <option key={variant.id} value={variant.id}>
          {patchName(variant.patchCode)}
        </option>
      ))}
    </NativeSelect>
  )
}
