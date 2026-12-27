import type { RefObject } from "react"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./slide-way.css"

/**
 * The pair of buttons that slides a box sideways, for a mouse, which cannot swipe. It stands at the end of the line
 * over the box, never over what the box shows; a button rests at the end it leads to and a box that fits has no pair.
 */
export function SlideWay({
  box,
  ends,
  back,
  on,
  step = 0.8,
}: {
  box: RefObject<HTMLElement | null>
  /** Which ends of the box hide more, from `useSlideEnds`. */
  ends: { start: boolean; end: boolean }
  /** What the buttons lead to, where "previous" and "next" would not say it. */
  back?: string
  on?: string
  /** How much of the box's width one press slides. */
  step?: number
}) {
  const { text } = useStreamLocale()
  if (!ends.start && !ends.end) return null
  const slide = (way: 1 | -1) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    box.current?.scrollBy({ left: way * box.current.clientWidth * step, behavior: calm ? "instant" : "smooth" })
  }
  return (
    <div className="sw">
      <button
        type="button"
        disabled={!ends.start}
        aria-label={back ?? text("Phần trước", "Previous")}
        onClick={() => slide(-1)}
      >
        <StreamIcon name="chevronLeft" size={16} />
      </button>
      <button type="button" disabled={!ends.end} aria-label={on ?? text("Phần sau", "Next")} onClick={() => slide(1)}>
        <StreamIcon name="chevronRight" size={16} />
      </button>
    </div>
  )
}
