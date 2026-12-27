import type { ReactNode } from "react"
import { SlideRow } from "../../components/slide-row"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"

/** A row of the stage that scrolls sideways: drags with the mouse, snaps to its cards. */
export function PassRail({ className, count, children }: { className: string; count?: number; children: ReactNode }) {
  const drag = useDragScroll<HTMLElement>("horizontal")
  return (
    <SlideRow
      as="ul"
      trackRef={drag.ref}
      row={{ className, "data-count": count === undefined ? undefined : String(count), ...drag.handlers }}
    >
      {children}
    </SlideRow>
  )
}
