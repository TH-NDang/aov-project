import { changeEffectLabel, changeMovement, valueDirectionLabel } from "@aov/ui/lib/change-direction"
import { Button } from "@aov/ui/components/button"
import { KIND_LABELS, type ChangeKind, type ChangeRow } from "../../model/patch-changes/patch-change-model"

/**
 * Under a stat or skill line being written: what its numbers did to the hero, with a way to take that as the label
 * when the label is empty or says the opposite. A change stronger in one part and weaker in another stays the
 * editor's call.
 */
export function ChangeKindHint({ row, onPick }: { row: ChangeRow; onPick: (kind: ChangeKind) => void }) {
  if ((row.type !== "STAT" && row.type !== "SKILL") || !row.oldValue.trim() || !row.newValue.trim()) return null
  const movement = changeMovement({
    statKey: row.type === "STAT" ? row.key : null,
    skillKey: row.type === "SKILL" ? row.key : null,
    fieldKey: row.type === "SKILL" ? row.field : null,
    oldValue: row.oldValue,
    newValue: row.newValue,
  })
  const effect = movement?.effect
  if (!movement || (effect !== "BUFF" && effect !== "NERF")) return null
  const fits = row.kind === effect || row.kind === "REWORK"
  if (fits) return null
  const opposite = row.kind === "BUFF" || row.kind === "NERF"
  return (
    <p className="type-meta flex flex-wrap items-center gap-x-2 gap-y-1" role={opposite ? "alert" : undefined}>
      <span className={opposite ? "text-(--aov-warning)" : undefined}>
        Số {valueDirectionLabel(movement.direction, "vi-VN").toLocaleLowerCase("vi-VN")}: tướng{" "}
        {changeEffectLabel(effect, "vi-VN")}
        {opposite && `, ngược với "${KIND_LABELS[row.kind as ChangeKind]}"`}.
      </span>
      <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => onPick(effect)}>
        Chọn "{KIND_LABELS[effect]}"
      </Button>
    </p>
  )
}
