import { Popover as PopoverPrimitive } from "radix-ui"
import "./popover-point.css"

/**
 * The point on the edge of a framed popover towards what opened it, drawn over the frame so that the line runs on
 * around it. The content must not cut off what stands over its edge.
 */
export function PopoverPoint() {
  return (
    <PopoverPrimitive.Arrow asChild width={16} height={8}>
      <svg className="aov-popover-point" viewBox="0 0 16 8" aria-hidden="true">
        <path d="M0 -1.5V-.5L8 7.5L16 -.5V-1.5Z" />
        <path d="M0 -.5L8 7.5L16 -.5" />
      </svg>
    </PopoverPrimitive.Arrow>
  )
}
