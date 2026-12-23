import { useState, type ComponentProps, type ReactNode } from "react"
import { Plus } from "lucide-react"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import "./fact-fields.css"

/** One fact of an entry: what it is, and its value, which is changed where it stands. `spot` lets a warning find it. */
export function Fact({ label, spot, children }: { label: string; spot?: string; children: ReactNode }) {
  return (
    <div className="fct" data-spot={spot}>
      <dt className="fct-label type-body">{label}</dt>
      <dd className="fct-value type-body">{children}</dd>
    </div>
  )
}

/** Text that turns into its own field when it is clicked, and back when it is left. */
export function FactText({
  label,
  spot,
  value,
  onChange,
  type = "text",
  maxLength = 200,
  placeholder,
  children,
}: {
  label: string
  spot?: string
  value: string
  /** None for someone who may only read. */
  onChange?: (value: string) => void
  type?: "text" | "date"
  maxLength?: number
  placeholder?: string
  /** How the value reads, where that is more than its text. */
  children?: ReactNode
}) {
  // Kept as it is typed: the value may be read back from it in another shape, such as a list of names.
  const [text, setText] = useState<string | null>(null)
  const [before, setBefore] = useState("")
  // Closed from the keyboard, the value takes the focus its field had.
  const [byKeys, setByKeys] = useState(false)
  const close = (keys: boolean) => {
    setByKeys(keys)
    setText(null)
  }
  if (text !== null && onChange)
    return (
      <Fact label={label} spot={spot}>
        <Input
          autoFocus
          aria-label={label}
          type={type}
          maxLength={type === "text" ? maxLength : undefined}
          placeholder={placeholder}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            onChange(event.target.value)
          }}
          onBlur={() => close(false)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            // Ctrl Enter closes it too, and goes on to save the entry.
            if (event.key === "Enter") close(true)
            if (event.key !== "Escape") return
            event.stopPropagation()
            onChange(before)
            close(true)
          }}
        />
      </Fact>
    )
  const open = () => {
    setBefore(value)
    setText(value)
  }
  return (
    <Fact label={label} spot={spot}>
      {!onChange ? (
        value ? (
          (children ?? value)
        ) : (
          <span className="text-muted-foreground">Chưa có</span>
        )
      ) : value ? (
        <button
          type="button"
          autoFocus={byKeys}
          className="fct-edit"
          title="Bấm để sửa"
          aria-label={`Sửa ${label.toLowerCase()}: ${value}`}
          onClick={open}
        >
          {children ?? value}
        </button>
      ) : (
        <AddFact label={label} onClick={open} />
      )}
    </Fact>
  )
}

/** Stands in for a value that is not there yet. */
export function AddFact({
  label,
  text = "Thêm",
  ...button
}: { label: string; text?: string } & ComponentProps<"button">) {
  return (
    <button type="button" className="fct-add type-body" aria-label={`${text} ${label.toLowerCase()}`} {...button}>
      <Plus aria-hidden /> {text}
    </button>
  )
}

/** One of a few values, a single click away. */
export function FactSelect({
  label,
  spot,
  value,
  options,
  empty = "Chưa rõ",
  onChange,
  children,
}: {
  label: string
  spot?: string
  value: string
  options: readonly (readonly [value: string, name: string])[]
  /** The choice that says nothing is known; left out where one of the options does. */
  empty?: string | null
  onChange?: (value: string) => void
  /** Said beside the list, such as a value it suggests. */
  children?: ReactNode
}) {
  const name = options.find(([option]) => option === value)?.[1]
  return (
    <Fact label={label} spot={spot}>
      {onChange ? (
        <NativeSelect
          aria-label={label}
          className="fct-select"
          data-empty={!name || undefined}
          value={name ? value : ""}
          onChange={(event) => onChange(event.target.value)}
        >
          {(empty || !name) && <option value="">{empty || "Chưa rõ"}</option>}
          {options.map(([option, text]) => (
            <option key={option} value={option}>
              {text}
            </option>
          ))}
        </NativeSelect>
      ) : (
        (name ?? <span className="text-muted-foreground">{empty || "Chưa rõ"}</span>)
      )}
      {children}
    </Fact>
  )
}
