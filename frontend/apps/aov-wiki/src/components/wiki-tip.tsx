import type { ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import "./wiki-tip.css"

/**
 * A small dark card that names what a mark or a picture stands for, shown above it while the pointer rests on it: a
 * bold first line and, when there is more to say, a muted second one. Wrap the page part in the shared
 * TooltipProvider so neighbouring tips open one after the other without a new wait.
 */
export function WikiTip({
  title,
  line,
  children,
}: {
  title: ReactNode
  line?: ReactNode
  /** One element that takes the pointer; it keeps its own name for screen readers. */
  children: ReactNode
}) {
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
