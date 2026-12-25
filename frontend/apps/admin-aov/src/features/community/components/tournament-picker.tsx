import { RecordPicker } from "@/features/tournaments/components/record-picker"
import type { PickerContext } from "@/features/tournaments/api/tournament-api"

/** `context` names the team or player whose page this is: their own tournaments come first. */
export function TournamentPicker({
  value,
  context,
  label = "Liên kết mùa giải",
  onChange,
}: {
  value?: string | null
  context?: PickerContext
  label?: string
  onChange: (value: string) => void
}) {
  return (
    <div className="grid gap-2">
      <span className="type-label">{label}</span>
      <RecordPicker kind="tournaments" label={label} value={value} context={context} onChange={onChange} />
    </div>
  )
}
