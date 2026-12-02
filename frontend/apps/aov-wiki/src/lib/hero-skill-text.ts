import type { HeroDerivedSkillText } from "./hero-api"

type Text = (vietnamese: string, english: string) => string

/**
 * The line that tells readers of an earlier patch how its skill numbers were found: worked back from the patch notes,
 * and how many changes the text could not take (ADR-016, 2026-12-02 addendum). Nothing when no change was read.
 */
export function derivedSkillTextLine(derived: HeroDerivedSkillText, text: Text): string | null {
  const left = derived.unapplied + derived.mechanics
  if (!derived.applied && !left) return null
  if (!left)
    return text(
      "Số liệu kỹ năng ở bản này được suy ra từ ghi chú cập nhật.",
      "Ability numbers for this version are worked out from the patch notes.",
    )
  if (!derived.applied)
    return text(
      `${left} thay đổi trong ghi chú cập nhật chưa có trong mô tả.`,
      `${left} patch-note ${left === 1 ? "change is" : "changes are"} not in the text yet.`,
    )
  return text(
    `Số liệu kỹ năng ở bản này được suy ra từ ghi chú cập nhật; ${left} thay đổi chưa có trong mô tả.`,
    `Ability numbers for this version are worked out from the patch notes; ${left} ${left === 1 ? "change is" : "changes are"} not in the text yet.`,
  )
}
