import { useRef, useState, type ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import "./wiki-tip.css"

/**
 * Whether a part marked `data-cut` inside the element is cut short to fit: an ellipsis, lines left out, or the whole
 * part left out, as the words of a button that shows only its icon where room is short.
 */
export function isCutShort(element: Element | null) {
  if (!element) return false
  const parts = [element, ...element.querySelectorAll("[data-cut]")].filter((part) => part.hasAttribute("data-cut"))
  return parts.some(
    (part) =>
      part.getClientRects().length === 0 ||
      part.scrollWidth > part.clientWidth + 1 ||
      part.scrollHeight > part.clientHeight + 1,
  )
}

/**
 * A small dark card that names what a mark or a picture stands for, shown above it while the pointer rests on it: a
 * bold first line and, when there is more to say, a muted second one. The app's TooltipProvider gives every tip one
 * short wait, and neighbouring tips open one after the other without a new one. It may wrap another overlay's trigger
 * (a dialog, a sheet, a popover) as long as that trigger takes `asChild`.
 *
 * With `cut`, the card is for a name that may be cut short to fit: it opens only while a part marked `data-cut` in the
 * element is cut short or not shown, and gives the whole name, so a name that shows whole needs no card. It stands in for the
 * browser's own plain title box, which the Wiki does not use.
 */
export function WikiTip({
  title,
  line,
  disabled = false,
  cut = false,
  side = "top",
  children,
}: {
  title: ReactNode
  line?: ReactNode
  /** Leaves the element as it is, for one whose own words already say it. */
  disabled?: boolean
  /** Opens only while a part marked `data-cut` inside the element is cut short. */
  cut?: boolean
  side?: "top" | "bottom"
  /** One element that takes the pointer; it keeps its own name for screen readers. */
  children: ReactNode
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  if (disabled) return children
  const control = cut ? { open, onOpenChange: (next: boolean) => setOpen(next && isCutShort(trigger.current)) } : {}
  return (
    // The card holds nothing to press, so it goes as soon as the pointer leaves the element instead of lingering
    // over its neighbours while the pointer heads its way.
    <Tooltip {...control} disableHoverableContent>
      <TooltipTrigger asChild ref={trigger}>
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={8} collisionPadding={12} className="wiki-tip">
        <span className="wiki-tip-card">
          <strong>{title}</strong>
          {line && <span className="wiki-tip-line">{line}</span>}
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
