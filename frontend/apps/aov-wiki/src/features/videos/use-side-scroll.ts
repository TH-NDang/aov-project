import { useEffect, useState, type RefObject } from "react"

export interface SideScroll {
  /** Nothing is hidden to the left. */
  atStart: boolean
  /** Nothing is hidden to the right. */
  atEnd: boolean
  /** Moves the row most of its width one way, smoothly. */
  move: (direction: 1 | -1) => void
}

/**
 * Where a row that scrolls sideways stands: whether more of it hides on either side, read again as it scrolls, resizes
 * or gains items. Wide screens draw buttons from it, since a mouse has no sideways swipe.
 */
export function useSideScroll(ref: RefObject<HTMLElement | null>): SideScroll {
  const [ends, setEnds] = useState({ atStart: true, atEnd: true })

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const read = () => {
      const atStart = element.scrollLeft <= 1
      const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 1
      setEnds((previous) => (previous.atStart === atStart && previous.atEnd === atEnd ? previous : { atStart, atEnd }))
    }
    read()
    element.addEventListener("scroll", read, { passive: true })
    const resized = new ResizeObserver(read)
    resized.observe(element)
    const changed = new MutationObserver(read)
    changed.observe(element, { childList: true })
    return () => {
      element.removeEventListener("scroll", read)
      resized.disconnect()
      changed.disconnect()
    }
  }, [ref])

  const move = (direction: 1 | -1) => {
    const element = ref.current
    element?.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: "smooth" })
  }
  return { ...ends, move }
}
