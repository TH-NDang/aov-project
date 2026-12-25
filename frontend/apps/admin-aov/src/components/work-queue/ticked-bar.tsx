import { Checkbox } from "@aov/ui/components/checkbox"
import { formatNumber } from "@/lib/text"
import type { ReactNode } from "react"

/** Ticks every drawn entry at once, says how many are ticked, and holds what can be done with them together. */
export function TickedBar({
  ticked,
  shown,
  onAll,
  onNone,
  children,
}: {
  ticked: number
  shown: number
  onAll: () => void
  onNone: () => void
  /** The steps for the ticked entries, drawn when there are some; the gold one stays with the open entry. */
  children: ReactNode
}) {
  const all = ticked > 0 && ticked >= shown
  return (
    <>
      <label className="que-all type-body">
        <Checkbox
          checked={all ? true : ticked ? "indeterminate" : false}
          disabled={!shown}
          onCheckedChange={() => (all ? onNone() : onAll())}
        />
        {ticked ? `Đã chọn ${formatNumber(ticked)}` : "Chọn hết"}
      </label>
      {ticked > 0 && children}
    </>
  )
}
