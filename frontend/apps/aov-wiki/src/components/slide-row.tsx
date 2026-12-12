import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react"
import { WikiIcon } from "./wiki-icon"
import "./slide-row.css"

/** Which ends of a sideways row hide more of it. */
function hiddenEnds(row: HTMLElement) {
  const max = row.scrollWidth - row.clientWidth
  return { start: row.scrollLeft > 1, end: row.scrollLeft < max - 1 }
}

/**
 * A row of choices, such as tabs, that slides sideways when it does not fit instead of cutting its last choice off:
 * the end that hides more fades out and holds a small round arrow that slides the row (only where there is a mouse),
 * and the chosen one (`aria-pressed` or `aria-current`) is brought into view whenever `chosen` changes. A row that
 * fits shows none of this.
 */
export function SlideRow({
  className,
  chosen,
  wheel = false,
  row: rowProps,
  children,
}: {
  /** The class of the frame around the row, which owns the rule under it, if any. */
  className?: string
  /** What is chosen in the row; a new value brings the chosen one into view. */
  chosen: unknown
  /**
   * A mouse wheel turned over the row slides it while there is more to see that way, for a row inside a panel whose
   * own scrolling the wheel should not reach. A row in the page leaves the wheel to the page.
   */
  wheel?: boolean
  /** The row's own attributes: its class, role and name. */
  row: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string | undefined>
  children: ReactNode
}) {
  const row = useRef<HTMLDivElement>(null)
  const [ends, setEnds] = useState({ start: false, end: false })

  useEffect(() => {
    const element = row.current
    if (!element) return
    const measure = () =>
      setEnds((current) => {
        const next = hiddenEnds(element)
        return next.start === current.start && next.end === current.end ? current : next
      })
    measure()
    const slide = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      const { start, end } = hiddenEnds(element)
      if ((event.deltaY < 0 && !start) || (event.deltaY > 0 && !end)) return
      event.preventDefault()
      element.scrollLeft += event.deltaY
    }
    element.addEventListener("scroll", measure, { passive: true })
    if (wheel) element.addEventListener("wheel", slide, { passive: false })
    // The row's own width and each choice's, so choices that come, go or grow (a count arriving) are measured too.
    const resize = new ResizeObserver(measure)
    const watch = () => {
      resize.disconnect()
      resize.observe(element)
      for (const child of element.children) resize.observe(child)
    }
    watch()
    const choices = new MutationObserver(watch)
    choices.observe(element, { childList: true })
    return () => {
      element.removeEventListener("scroll", measure)
      element.removeEventListener("wheel", slide)
      resize.disconnect()
      choices.disconnect()
    }
  }, [wheel])

  // The chosen one is kept in view, clear of the faded ends.
  useEffect(() => {
    const element = row.current
    const current = element?.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current]')
    if (!element || !current) return
    const room = 40
    const left = current.offsetLeft - element.offsetLeft
    if (left - room < element.scrollLeft) element.scrollTo({ left: Math.max(0, left - room), behavior: "smooth" })
    else if (left + current.offsetWidth + room > element.scrollLeft + element.clientWidth)
      element.scrollTo({ left: left + current.offsetWidth + room - element.clientWidth, behavior: "smooth" })
  }, [chosen])

  const slideBy = (direction: 1 | -1) => {
    const element = row.current
    if (element) element.scrollBy({ left: direction * element.clientWidth * 0.6, behavior: "smooth" })
  }

  return (
    <div
      className={["wiki-slide-row", className].filter(Boolean).join(" ")}
      data-start={ends.start || undefined}
      data-end={ends.end || undefined}
    >
      <div ref={row} {...rowProps} className={["wiki-slide-row-track", rowProps.className].filter(Boolean).join(" ")}>
        {children}
      </div>
      {(["start", "end"] as const).map((end) => (
        <button
          key={end}
          type="button"
          className="wiki-slide-row-arrow"
          data-end={end}
          hidden={!ends[end]}
          tabIndex={-1}
          aria-hidden="true"
          // A press keeps the focus where it was, as in a search field whose panel must stay open.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => slideBy(end === "start" ? -1 : 1)}
        >
          <WikiIcon name={end === "start" ? "chevronLeft" : "chevronRight"} size={16} />
        </button>
      ))}
    </div>
  )
}
