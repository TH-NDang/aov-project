import type { ComponentProps, ReactElement } from "react"
import { Button } from "@aov/ui/components/button"
import { Kbd } from "@aov/ui/components/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"

/** The name of a control, and the key that does the same. */
export function Tip({ label, keys, children }: { label: string; keys?: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent sideOffset={6} className="flex items-center gap-2">
        {label}
        {keys && <Kbd>{keys}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
}

/** A button that is only an icon, always with its name. */
export function IconButton({
  label,
  keys,
  ...props
}: ComponentProps<typeof Button> & { label: string; keys?: string }) {
  return (
    <Tip label={label} keys={keys}>
      <Button type="button" variant="ghost" size="icon" aria-label={label} {...props} />
    </Tip>
  )
}
