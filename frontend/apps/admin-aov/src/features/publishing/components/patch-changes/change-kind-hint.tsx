import { Button } from "@aov/ui/components/button"
import { lineMovement } from "../../model/patch-changes/change-line-model"
import { KIND_LABELS, type ChangeKind, type ChangeRow } from "../../model/patch-changes/patch-change-model"

/**
 * Under a line whose picked label says the opposite of its numbers: what they did to the hero, and a way to take that
 * as the label. A rework, or a change stronger in one part and weaker in another, stays the editor's call.
 */
export function ChangeKindHint({ row, onPick }: { row: ChangeRow; onPick: (kind: ChangeKind) => void }) {
  if (row.kind !== "BUFF" && row.kind !== "NERF") return null
  const effect = lineMovement(row)?.effect
  if ((effect !== "BUFF" && effect !== "NERF") || effect === row.kind) return null
  return (
    <p className="type-meta flex flex-wrap items-center gap-x-2" role="alert">
      <span className="text-(--aov-warning)">Theo số liệu là {KIND_LABELS[effect]}.</span>
      <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => onPick(effect)}>
        Đổi nhãn
      </Button>
    </p>
  )
}
