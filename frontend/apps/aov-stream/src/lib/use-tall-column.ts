import { useEffect, type RefObject } from "react"

/**
 * Lets a column pinned beside the page be read to its end when it is taller than the window. Scrolling down moves it
 * with the page until its end shows, then holds it there; scrolling up moves it back until its head shows. The browser
 * does the moving and the holding: this only says, each time the reader turns round, where in its track the column
 * stands (`--held-from`), how tall it is (`--held-height`) and which end is held (`data-held`), which
 * side-column.css turns into a sticky edge. A column that fits the window stays pinned under the bar either way.
 */
export function useTallColumn(column: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const held = column.current
    const track = held?.parentElement
    if (!held || !track) return

    const place = () => held.getBoundingClientRect().top - track.getBoundingClientRect().top
    let last = window.scrollY
    let from = 0
    // Where the column stood in its track before the latest scroll, which is where it leaves from when the reader turns.
    let stood = 0
    const holdFrom = (offset: number, end: "head" | "foot") => {
      from = Math.max(0, offset)
      track.style.setProperty("--held-from", `${from}px`)
      held.dataset.held = end
    }

    const onScroll = () => {
      const y = window.scrollY
      if (y === last) return
      const end = y > last ? "foot" : "head"
      last = y
      if (held.dataset.held !== end) holdFrom(stood, end)
      stood = place()
      // Back at the head of its track it needs no room kept above it, which would hold a shorter page open.
      if (end === "head" && stood <= 0 && from > 0) holdFrom(0, end)
    }
    const measure = () => {
      track.style.setProperty("--held-height", `${held.offsetHeight}px`)
      stood = place()
    }
    // A window of another height holds the column afresh: one it now fits in would else keep its head out of sight.
    const onResize = () => {
      holdFrom(0, "foot")
      stood = place()
    }
    const size = new ResizeObserver(measure)

    holdFrom(0, "foot")
    measure()
    size.observe(held)
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    return () => {
      size.disconnect()
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onResize)
    }
  }, [column])
}
