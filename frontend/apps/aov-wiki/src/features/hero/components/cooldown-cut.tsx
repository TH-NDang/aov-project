import { useWikiText } from "../../../context/wiki-context"
import { COOLDOWN_REDUCTION_STOPS } from "../../../lib/cooldown-reduction"
import "./cooldown-cut.css"

/** The reduction every cooldown of the kit is read with, one press a step, always in sight at the kit's foot. */
export function CooldownCut({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const text = useWikiText()
  const label = text("Giảm hồi chiêu", "Cooldown Speed")
  return (
    <div className="wiki-cooldown-cut" role="group" aria-label={label}>
      <span>{label}</span>
      {COOLDOWN_REDUCTION_STOPS.map((stop) => (
        <button type="button" key={stop} aria-pressed={stop === value} onClick={() => onChange(stop)}>
          {stop}%
        </button>
      ))}
    </div>
  )
}
