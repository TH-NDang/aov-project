import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { NativeSelect } from "@/components/native-select"
import { CAUSE_NAMES, type VersionCause } from "@/lib/version-causes"
import type { Revision } from "@/lib/hero-types"
import type { Variant } from "../../api/publication-overview"

const PATCH = "GAME_PATCH:"
const day = (code: string) => (/^\d{4}-\d{2}-\d{2}$/.test(code) ? formatCalendarDate(code) : code)

/** Asks once, where the change is sent, whether it corrects the Wiki or follows a patch newer than the version. */
export function DraftReasonSelect<C extends VersionCause>({
  revision,
  variants,
  causes,
  value,
  onChange,
  disabled,
}: {
  revision: Pick<Revision, "rulesetId" | "effectiveFromPatchVariantId">
  variants: readonly Variant[]
  /** The reasons this kind of entry records besides a patch, the usual one first. */
  causes: readonly C[]
  value: { cause: C | "GAME_PATCH"; patchVariantId: string | null }
  onChange: (reason: { cause: C | "GAME_PATCH"; patchVariantId: string | null }) => void
  disabled: boolean
}) {
  const own = variants.filter((patch) => patch.rulesetId === revision.rulesetId && patch.status === "PUBLISHED")
  const base = own.find((patch) => patch.id === revision.effectiveFromPatchVariantId)?.rulesetOrdinal ?? -1
  const later = own.filter((patch) => patch.rulesetOrdinal > base).sort((a, b) => b.rulesetOrdinal - a.rulesetOrdinal)
  return (
    <label className="flex min-w-0 items-center gap-2">
      <span className="hidden shrink-0 @min-[40rem]/draft-bar:block">Vì</span>
      <NativeSelect
        aria-label="Lý do thay đổi"
        className="min-w-0"
        disabled={disabled}
        value={value.patchVariantId ? PATCH + value.patchVariantId : value.cause}
        onChange={({ target }) =>
          onChange(
            target.value.startsWith(PATCH)
              ? { cause: "GAME_PATCH", patchVariantId: target.value.slice(PATCH.length) }
              : { cause: target.value as C, patchVariantId: null },
          )
        }
      >
        <option value={causes[0]}>{CAUSE_NAMES[causes[0]]}</option>
        {later.map((patch) => (
          <option key={patch.id} value={PATCH + patch.id}>
            Patch {day(patch.patchCode)}
          </option>
        ))}
        {causes.slice(1).map((cause) => (
          <option key={cause} value={cause}>
            {CAUSE_NAMES[cause]}
          </option>
        ))}
      </NativeSelect>
    </label>
  )
}
