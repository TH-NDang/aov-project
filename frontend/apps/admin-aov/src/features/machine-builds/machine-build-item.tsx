import { itemFits } from "@aov/ui/lib/build-items"
import type { BuildReferences } from "@/features/builds/build-references"
import { Piece } from "@/features/builds/build-pieces"
import { ReferencePicker } from "@/features/builds/reference-picker"

/** One item of the build where it stands, with what it gives under the mouse. Pressing it changes it; a reader opens its card. */
export function MachineBuildItem({
  items,
  slot,
  references,
  onPut,
}: {
  items: readonly string[]
  slot: number
  references: BuildReferences
  /** None for a reader. */
  onPut?: (slot: number, id: string) => void
}) {
  const id = items[slot]!
  if (!onPut) return <Piece kind="item" id={id} references={references} className="size-14" />
  /** What the other slots hold, beside which the item must fit. */
  const held = items.map((item, at) => (at === slot ? null : { group: references.itemGroup(item) }))
  return (
    <span className="bpc-slot">
      <ReferencePicker
        kind="item"
        required
        peek
        value={id}
        references={references}
        label={`Món ô ${slot + 1}`}
        filter={(entity) => items.includes(entity.id) || itemFits(held, { group: references.itemGroup(entity.id) })}
        noteOf={(entity) => {
          const at = items.indexOf(entity.id)
          return at < 0 || at === slot ? undefined : `Ô ${at + 1}`
        }}
        onChange={(next) => next && onPut(slot, next)}
      />
    </span>
  )
}
