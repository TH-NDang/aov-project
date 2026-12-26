import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react"
import "./swipe-panes.css"

/** How long the row rests before a browser without `scrollend` counts the swipe as over. */
const REST = 140

/**
 * What a phone reads one at a time, side by side, such as a hero's abilities under their tabs: a swipe anywhere on the
 * one being read brings the next, and the tabs' marker follows the finger. The row is only as tall as what is on
 * screen, growing or shrinking between two panes as they pass, so a short one never leaves a hole under it.
 */
export function SwipePanes({
  panes,
  chosen,
  marker,
  onChoose,
}: {
  panes: readonly ReactNode[]
  chosen: number
  /** The line under the tabs, told where the row stands in `--wiki-swipe-at`: 0 for the first pane, 1 for the next. */
  marker: RefObject<HTMLElement | null>
  onChoose: (at: number) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const choose = useRef({ chosen, onChoose })
  useEffect(() => {
    choose.current = { chosen, onChoose }
  })

  useLayoutEffect(() => {
    const box = row.current
    if (!box) return
    const items = [...box.children] as HTMLElement[]
    // Kept from the observer, so following a finger never measures the page.
    let width = box.clientWidth
    const heights = items.map((item) => item.offsetHeight)
    const draw = () => {
      if (!width) return
      const at = Math.min(Math.max(box.scrollLeft / width, 0), items.length - 1)
      const from = Math.floor(at)
      const low = heights[from]!
      const high = heights[Math.min(from + 1, items.length - 1)]!
      box.style.height = `${Math.round(low + (high - low) * (at - from))}px`
      marker.current?.style.setProperty("--wiki-swipe-at", String(at))
    }
    const settle = () => {
      // While the phone turns, the row still stands where the old width left it; the observer puts it right.
      if (!width || box.clientWidth !== width) return
      const at = Math.round(box.scrollLeft / width)
      if (at !== choose.current.chosen) choose.current.onChoose(at)
    }
    box.scrollLeft = choose.current.chosen * width
    draw()
    const sizes = new ResizeObserver((entries) => {
      for (const { target, borderBoxSize } of entries) {
        if (target !== box) heights[items.indexOf(target as HTMLElement)] = borderBoxSize[0]!.blockSize
        // Turning the phone keeps the pane being read on screen.
        else if (box.clientWidth !== width) {
          width = box.clientWidth
          box.scrollTo({ left: choose.current.chosen * width, behavior: "instant" })
        }
      }
      draw()
    })
    for (const target of [box, ...items]) sizes.observe(target)
    const ends = "onscrollend" in window
    let rest: number | undefined
    const follow = () => {
      draw()
      if (ends) return
      window.clearTimeout(rest)
      rest = window.setTimeout(settle, REST)
    }
    box.addEventListener("scroll", follow, { passive: true })
    if (ends) box.addEventListener("scrollend", settle)
    return () => {
      window.clearTimeout(rest)
      sizes.disconnect()
      box.removeEventListener("scroll", follow)
      box.removeEventListener("scrollend", settle)
    }
  }, [marker, panes.length])

  // A tab or something else on the page chose another pane: the row goes to it. After a swipe it is already there.
  useEffect(() => {
    const box = row.current
    if (!box || Math.round(box.scrollLeft / box.clientWidth) === chosen) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    box.scrollTo({ left: chosen * box.clientWidth, behavior: still ? "instant" : "smooth" })
  }, [chosen])

  return (
    <div className="wiki-swipe" ref={row}>
      {panes.map((pane, at) => (
        <div key={at} className="wiki-swipe-pane" inert={at !== chosen}>
          {pane}
        </div>
      ))}
    </div>
  )
}
