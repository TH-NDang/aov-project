import { NativeSelect } from "@/components/native-select"
import { hasRulesetChoice } from "@/lib/default-ruleset"
import type { useImageContext } from "../../../media/components/characters/character-image-context"

/** Which rules the catalog is read under; nothing to pick while there is only one set. */
export function RulesetSelect({
  context: { rulesets, rulesetId },
  onChange,
}: {
  context: Pick<ReturnType<typeof useImageContext>, "rulesets" | "rulesetId">
  onChange: (id: string) => void
}) {
  if (!hasRulesetChoice(rulesets.data)) return null
  return (
    <NativeSelect
      aria-label="Bộ quy tắc"
      className="max-w-52"
      value={rulesetId}
      onChange={(event) => onChange(event.target.value)}
    >
      {rulesets.data?.map((ruleset) => (
        <option key={ruleset.id} value={ruleset.id}>
          {ruleset.code}
        </option>
      ))}
    </NativeSelect>
  )
}
