import type { ReactNode } from "react"
import { Button } from "@aov/ui/components/button"
import { Kbd } from "@aov/ui/components/kbd"
import "./queue-foot.css"

interface FootStep {
  label: string
  onClick: () => void
  disabled?: boolean
}

/** What can be done with the open entry: a main step (Enter), another way to leave the list (X), then the rest. */
export function QueueFoot({ main, skip, children }: { main?: FootStep; skip?: FootStep; children?: ReactNode }) {
  return (
    <div className="que-foot">
      {main && (
        <Button type="button" data-queue-main disabled={main.disabled} onClick={main.onClick}>
          {main.label} <Kbd className="que-key que-key-main">Enter</Kbd>
        </Button>
      )}
      {skip && (
        <Button
          type="button"
          variant={main ? "ghost" : "outline"}
          data-queue-skip
          disabled={skip.disabled}
          onClick={skip.onClick}
        >
          {skip.label} <Kbd className="que-key">X</Kbd>
        </Button>
      )}
      {children && <div className="que-foot-more">{children}</div>}
    </div>
  )
}
