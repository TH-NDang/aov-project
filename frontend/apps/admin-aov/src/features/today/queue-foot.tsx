import type { ReactNode } from "react"
import { Button } from "@aov/ui/components/button"
import { Kbd } from "@aov/ui/components/kbd"
import "./queue-foot.css"

interface FootStep {
  label: string
  onClick: () => void
  disabled?: boolean
}

/** What can be done with the open entry: one main step (Enter), one other way to leave the list (X), then the rest. */
export function QueueFoot({ main, skip, children }: { main: FootStep; skip?: FootStep; children?: ReactNode }) {
  return (
    <div className="tdy-foot">
      <Button type="button" data-queue-main disabled={main.disabled} onClick={main.onClick}>
        {main.label} <Kbd className="tdy-key tdy-key-main">Enter</Kbd>
      </Button>
      {skip && (
        <Button type="button" variant="ghost" data-queue-skip disabled={skip.disabled} onClick={skip.onClick}>
          {skip.label} <Kbd className="tdy-key">X</Kbd>
        </Button>
      )}
      {children && <div className="tdy-foot-more">{children}</div>}
    </div>
  )
}
