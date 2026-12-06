import * as React from "react"
import { cn } from "@aov/ui/lib/utils"
import { HoverCard as HoverCardPrimitive } from "radix-ui"
import { PopoverBoundary } from "./popover"

function HoverCard({ ...props }: React.ComponentProps<typeof HoverCardPrimitive.Root>) {
  return <HoverCardPrimitive.Root data-slot="hover-card" {...props} />
}

function HoverCardTrigger({ ...props }: React.ComponentProps<typeof HoverCardPrimitive.Trigger>) {
  return <HoverCardPrimitive.Trigger data-slot="hover-card-trigger" {...props} />
}

function HoverCardContent({
  className,
  align = "center",
  sideOffset = 4,
  style,
  ...props
}: React.ComponentProps<typeof HoverCardPrimitive.Content>) {
  const boundary = React.useContext(PopoverBoundary)
  return (
    <HoverCardPrimitive.Portal data-slot="hover-card-portal">
      <HoverCardPrimitive.Content
        data-slot="hover-card-content"
        align={align}
        sideOffset={sideOffset}
        collisionBoundary={boundary ?? undefined}
        collisionPadding={boundary ? 8 : undefined}
        style={boundary ? { maxWidth: "var(--radix-hover-card-content-available-width)", ...style } : style}
        className={cn(
          "z-50 w-64 origin-(--radix-hover-card-content-transform-origin) rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-hidden data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          boundary && "max-h-(--radix-hover-card-content-available-height) overflow-y-auto",
          className,
        )}
        {...props}
      />
    </HoverCardPrimitive.Portal>
  )
}

/** A small point on the edge of the card, towards what opened it; a card that scrolls keeps it outside the scrolling. */
function HoverCardArrow({ ...props }: React.ComponentProps<typeof HoverCardPrimitive.Arrow>) {
  return <HoverCardPrimitive.Arrow data-slot="hover-card-arrow" {...props} />
}

export { HoverCard, HoverCardTrigger, HoverCardContent, HoverCardArrow }
