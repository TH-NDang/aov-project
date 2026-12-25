import { useEffect, useState, type RefObject } from "react"

/** Which ends of a box that slides sideways hide more of it; neither when all of it fits. */
export function useSlideEnds(box: RefObject<HTMLElement | null>) {
  const [ends, setEnds] = useState({ start: false, end: false })
  useEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => {
      const start = element.scrollLeft > 1
      const end = element.scrollLeft < element.scrollWidth - element.clientWidth - 1
      setEnds((now) => (now.start === start && now.end === end ? now : { start, end }))
    }
    measure()
    element.addEventListener("scroll", measure, { passive: true })
    const resize = new ResizeObserver(measure)
    resize.observe(element)
    for (const child of element.children) resize.observe(child)
    return () => {
      element.removeEventListener("scroll", measure)
      resize.disconnect()
    }
  }, [box])
  return ends
}
