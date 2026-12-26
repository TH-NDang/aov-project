import { useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import { isCutShort } from "@aov/ui/lib/cut-short"
import "./wiki-tip.css"

/**
 * A small dark card that names what a mark or a picture stands for, shown above it while the pointer rests on it: a
 * bold first line and, when there is more to say, a muted second one. The app's TooltipProvider gives every tip one
 * short wait, and neighbouring tips open one after the other without a new one. It may wrap another overlay's trigger
 * (a dialog, a sheet, a popover) as long as that trigger takes `asChild`.
 *
 * With `cut`, the card is for a name that may be cut short to fit: it opens only while a part marked `data-cut` in the
 * element is cut short or not shown, and gives the whole name, so a name that shows whole needs no card. It stands in for the
 * browser's own plain title box, which the Wiki does not use.
 *
 * A `hint` under both says what a press does, where nobody would guess it.
 *
 * With `press`, the card is what the element is for: a tap, a click or a key opens and closes it as well, so a reader
 * on a touch screen gets it too.
 */
export function WikiTip({
  title,
  line,
  hint,
  disabled = false,
  cut = false,
  press = false,
  side = "top",
  children,
}: {
  title: ReactNode
  line?: ReactNode
  hint?: ReactNode
  /** Leaves the element as it is, for one whose own words already say it. */
  disabled?: boolean
  /** Opens only while a part marked `data-cut` inside the element is cut short. */
  cut?: boolean
  /** Opens on a press too, for a button that does nothing else. */
  press?: boolean
  side?: "top" | "bottom"
  /** One element that takes the pointer; it keeps its own name for screen readers. */
  children: ReactNode
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  // A press first closes an open card, so whether it was open is read before that. A mouse opens it by resting on the
  // element, so its click leaves it open.
  const wasOpen = useRef(false)
  if (disabled) return children
  const control =
    cut || press
      ? { open, onOpenChange: (next: boolean) => setOpen(next && (!cut || isCutShort(trigger.current))) }
      : {}
  const presses = press
    ? {
        onPointerDown: (event: PointerEvent) => (wasOpen.current = open && event.pointerType !== "mouse"),
        onClick: (event: MouseEvent) => {
          event.preventDefault()
          // A key presses without a pointer, so nothing has closed the card before it.
          setOpen(event.detail === 0 ? !open : !wasOpen.current)
        },
      }
    : {}
  return (
    // The card holds nothing to press, so it goes as soon as the pointer leaves the element instead of lingering
    // over its neighbours while the pointer heads its way.
    <Tooltip {...control} disableHoverableContent>
      <TooltipTrigger asChild ref={trigger} {...presses}>
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={8} collisionPadding={12} className="wiki-tip">
        <span className="wiki-tip-card">
          <strong>{title}</strong>
          {line && <span className="wiki-tip-line">{line}</span>}
          {hint && <span className="wiki-tip-hint">{hint}</span>}
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
