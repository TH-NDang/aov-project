import { useId } from "react"
import { LockOpen } from "lucide-react"
import { Input } from "@aov/ui/components/input"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import { singleParagraph } from "./skill-summary-field"

/** What the server accepts: one line of at most 200 characters. */
export const SKILL_CONDITION_LIMIT = 200

/** Nothing written is stored as no condition. */
export const conditionValue = (text: string) => (singleParagraph(text).trim() ? singleParagraph(text) : null)

/** How the Wiki names the line: entering a form, or when an enhanced or later cast applies. */
export const conditionLabel = (kind: SkillVariantKind | null) => (kind === "FORM" ? "Vào dạng" : "Dùng được khi")

const hints: Record<SkillVariantKind | "OTHER", string> = {
  FORM: "Cách vào dạng này, ví dụ: Sau khi dùng chiêu 3. Viết ở một chiêu của dạng là đủ.",
  ENHANCED: "Khi nào chiêu được cường hóa, ví dụ: Đủ 4 điểm cộng dồn.",
  RECAST: "Khi nào dùng tiếp được, ví dụ: Trong 5 giây sau lần trước.",
  OTHER: "Khi nào biến thể này xuất hiện.",
}

/** The one line the Wiki shows on a variant: how to enter its form, or when the enhanced version or recast applies. */
export function SkillConditionField({
  value,
  onChange,
  kind,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  kind: SkillVariantKind | null
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="type-label flex min-h-8 items-center gap-2">
        <LockOpen aria-hidden className="size-4 text-muted-foreground" />
        {conditionLabel(kind)}
      </label>
      <Input
        id={id}
        maxLength={SKILL_CONDITION_LIMIT}
        disabled={disabled}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(event) => onChange(singleParagraph(event.target.value))}
      />
      <p id={`${id}-hint`} className="type-meta">
        {hints[kind ?? "OTHER"]}
      </p>
    </div>
  )
}
