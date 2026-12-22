import { useLayoutEffect, useRef } from "react"
import "./glide-mark.css"

const GLIDE: KeyframeAnimationOptions = { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }

/**
 * The mark of the chosen one in a row of choices, such as the line under a tab: one element that glides from the old
 * choice to the new one instead of going out here and coming on there. It is drawn inside the row, before the choices,
 * and takes the place of the one that is `aria-pressed` or `aria-current`; the row is its positioned box. Its look
 * comes from `className`. It glides with a transform alone, from wherever it stands, so a quick second choice turns it
 * around in passing; a resize, or a reader who asked for less motion, puts it in place at once.
 */
export function GlideMark({
  className,
  chosen,
  tone,
}: {
  className: string
  /** What is chosen; a new value sends the mark to it. */
  chosen: string
  /** The colour it takes over the chosen one, as `currentColor`. */
  tone?: string
}) {
  const mark = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const element = mark.current
    const row = element?.parentElement
    const choice = row?.querySelector<HTMLElement>(':scope > :is([aria-pressed="true"], [aria-current])')
    if (!element || !row) return
    if (!choice) {
      element.style.width = "0"
      return
    }
    const place = () => {
      element.style.left = `${choice.offsetLeft}px`
      element.style.top = `${choice.offsetTop}px`
      element.style.width = `${choice.offsetWidth}px`
      element.style.height = `${choice.offsetHeight}px`
    }
    const from = element.getBoundingClientRect()
    for (const animation of element.getAnimations()) if (!(animation instanceof CSSTransition)) animation.cancel()
    place()
    const to = element.getBoundingClientRect()
    const still = !from.width || !to.width || (from.left === to.left && from.width === to.width)
    if (!still && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      element.animate(
        { transform: [`translateX(${from.left - to.left}px) scaleX(${from.width / to.width})`, "none"] },
        GLIDE,
      )
    const resize = new ResizeObserver(place)
    resize.observe(row)
    for (const each of row.children) if (each !== element) resize.observe(each)
    return () => resize.disconnect()
  }, [chosen])
  return <span ref={mark} className={`wiki-glide-mark ${className}`} style={{ color: tone }} aria-hidden="true" />
}
