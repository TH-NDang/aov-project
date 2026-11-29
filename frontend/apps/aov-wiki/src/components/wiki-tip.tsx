import type { ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import "./wiki-tip.css"

/**
 * A small dark card that names what a mark or a picture stands for, shown above it while the pointer rests on it: a
 * bold first line and, when there is more to say, a muted second one. The app's TooltipProvider gives every tip one
 * short wait, and neighbouring tips open one after the other without a new one. It may wrap another overlay's trigger
 * (a dialog, a sheet, a popover) as long as that trigger takes `asChild`.
 */
export function WikiTip({
  title,
  line,
  disabled = false,
  children,
}: {
  title: ReactNode
  line?: ReactNode
  /** Leaves the element as it is, for one whose own words already say it. */
  disabled?: boolean
  /** One element that takes the pointer; it keeps its own name for screen readers. */
  children: ReactNode
}) {
  if (disabled) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" sideOffset={8} collisionPadding={12} className="wiki-tip">
        <span className="wiki-tip-card">
          <strong>{title}</strong>
          {line && <span className="wiki-tip-line">{line}</span>}
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
