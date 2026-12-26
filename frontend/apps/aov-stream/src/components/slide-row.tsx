import type { ReactNode } from "react"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import { useSlideEnds } from "../lib/use-slide-ends"
import { StreamIcon } from "./stream-icon"
import "./slide-row.css"

/**
 * Cards side by side that slide: swiped by a finger, dragged by a mouse or moved by the round arrow at an end that
 * hides more. Each child is a card; `--sl-card` on `className` is how wide one is. A row that fits shows no arrow.
 */
export function SlideRow({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const { ref, handlers } = useDragScroll<HTMLUListElement>("horizontal")
  const ends = useSlideEnds(ref)
  const slide = (way: 1 | -1) => {
    const row = ref.current
    row?.scrollBy({ left: way * row.clientWidth * 0.8, behavior: "smooth" })
  }
  return (
    <div className={className ? `sl ${className}` : "sl"}>
      <ul
        ref={ref}
        className="sl-cards"
        aria-label={label}
        {...handlers}
        onFocus={({ target }) => {
          // Browsers leave a card that is half hidden where it is. A press of the mouse must not move it either.
          if (target.matches(":focus-visible"))
            target.closest("li")?.scrollIntoView({ block: "nearest", inline: "nearest" })
        }}
      >
        {children}
      </ul>
      {(["start", "end"] as const).map((end) => (
        // The cards are reached by the keyboard one after another, which slides the row, so the arrows are the mouse's.
        <button
          key={end}
          type="button"
          className="sl-arrow"
          data-end={end}
          hidden={!ends[end]}
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => slide(end === "start" ? -1 : 1)}
        >
          <StreamIcon name={end === "start" ? "chevronLeft" : "chevronRight"} size={18} />
        </button>
      ))}
    </div>
  )
}
