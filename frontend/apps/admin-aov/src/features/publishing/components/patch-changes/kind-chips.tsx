import { useId } from "react"
import { changeKindIcon } from "@aov/ui/components/change-kind-icons"
import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { cn } from "@aov/ui/lib/utils"
import { changeTextTone, useChangeColors } from "./change-color-preferences"
import "./kind-chips.css"

/** What a patch did to a hero, all of the answers in sight: one press instead of opening a list. */
export function KindChips({
  label,
  kinds,
  value,
  onChange,
}: {
  label: string
  kinds: readonly string[]
  value: string
  onChange: (kind: string) => void
}) {
  const name = useId()
  const { colors } = useChangeColors()
  return (
    <div role="radiogroup" aria-label={label} className="kch-chips">
      {kinds.map((kind) => {
        const Icon = changeKindIcon(kind)
        const checked = kind === value
        return (
          <label
            key={kind}
            data-checked={checked || undefined}
            className={cn("kch-chip type-label", checked && changeTextTone(kind, colors))}
          >
            <input type="radio" name={name} value={kind} checked={checked} onChange={() => onChange(kind)} />
            {Icon && <Icon aria-hidden className="size-4" />}
            {kind === "OTHER" ? "Khác" : changeKindLabel(kind, "vi-VN")}
          </label>
        )
      })}
    </div>
  )
}
