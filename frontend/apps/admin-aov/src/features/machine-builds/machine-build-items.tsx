import { itemFits } from "@aov/ui/lib/build-items"
import type { BuildReferences } from "@/features/builds/build-references"
import { ReferenceIcon, ReferencePicker } from "@/features/builds/reference-picker"
import "@/features/builds/build-pieces.css"

/** The six items in the order they are bought. Pressing one changes it; a reader only sees them. */
export function MachineBuildItems({
  items,
  references,
  onPut,
}: {
  items: readonly string[]
  references: BuildReferences
  /** None for a reader. */
  onPut?: (slot: number, id: string) => void
}) {
  /** What the other slots hold, beside which a slot's item must fit. */
  const held = (slot: number) => items.map((id, at) => (at === slot ? null : { group: references.itemGroup(id) }))
  return (
    <ol className="mbe-items">
      {items.map((id, slot) => (
        <li key={slot} className="bpc-slot">
          {onPut ? (
            <ReferencePicker
              kind="item"
              required
              value={id}
              references={references}
              label={`Món ô ${slot + 1}`}
              filter={(entity) =>
                items.includes(entity.id) || itemFits(held(slot), { group: references.itemGroup(entity.id) })
              }
              noteOf={(entity) => {
                const at = items.indexOf(entity.id)
                return at < 0 || at === slot ? undefined : `Ô ${at + 1}`
              }}
              onChange={(next) => next && onPut(slot, next)}
            />
          ) : (
            <ReferenceIcon kind="item" id={id} references={references} className="size-11" />
          )}
          <span aria-hidden="true" className="bpc-order">
            {slot + 1}
          </span>
        </li>
      ))}
    </ol>
  )
}
