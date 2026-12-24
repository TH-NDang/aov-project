import { useStreamLocale } from "../../../components/stream-locale"
import "./autoplay-switch.css"

/** Whether the next video plays by itself once one ends, as a small switch at the end of a heading. */
export function AutoplaySwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const { text } = useStreamLocale()
  return (
    <button type="button" role="switch" className="as" aria-checked={on} onClick={() => onChange(!on)}>
      {text("Tự phát", "Autoplay")}
      <span aria-hidden="true" />
    </button>
  )
}
