import { useState } from "react"
import { Textarea } from "@aov/ui/components/textarea"
import { EntryPart } from "@/components/entry-part"

/** The few words readers see first of a mode, its guide or its map. */
export function IntroPart({
  value,
  maxLength,
  onChange,
}: {
  value?: string | null
  maxLength?: number
  /** None for someone who may only read. */
  onChange?: (value: string | null) => void
}) {
  const [writing, setWriting] = useState(false)
  return (
    <EntryPart
      name="Giới thiệu"
      editing={writing && !!onChange}
      onEdit={onChange && (() => setWriting(true))}
      onDone={() => setWriting(false)}
      form={() => (
        <Textarea
          aria-label="Giới thiệu"
          rows={4}
          maxLength={maxLength}
          value={value ?? ""}
          onChange={(event) => onChange?.(event.target.value || null)}
        />
      )}
    >
      <p className={`type-body whitespace-pre-line ${value ? "" : "text-muted-foreground"}`}>
        {value || "Chưa có giới thiệu"}
      </p>
    </EntryPart>
  )
}
