import { HoverCardArrow } from "@aov/ui/components/hover-card"
import "./card-arrow.css"

/** The point of a floating card towards what opened it, drawn on the card's own colour over its edge. */
export function CardArrow() {
  return (
    <HoverCardArrow asChild width={20} height={10}>
      <svg className="tn-card-arrow" viewBox="0 0 20 10" aria-hidden="true">
        <path d="M0 0 10 10 20 0" />
      </svg>
    </HoverCardArrow>
  )
}
