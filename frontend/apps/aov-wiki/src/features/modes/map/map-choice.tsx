import { useId } from "react"
import "./map-choice.css"

/** One of a few settings of the lanes: a name and a button for each, the chosen one in gold. */
export function MapChoice<Value>({
  name,
  options,
  value,
  onChange,
}: {
  name: string
  options: readonly { value: Value; label: string }[]
  /** Undefined where none of them holds. */
  value: Value | undefined
  onChange: (value: Value) => void
}) {
  const id = useId()
  return (
    <div className="wiki-map-choice" role="group" aria-labelledby={id}>
      <span id={id}>{name}</span>
      <div>
        {options.map((option) => (
          <button
            type="button"
            key={option.label}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
