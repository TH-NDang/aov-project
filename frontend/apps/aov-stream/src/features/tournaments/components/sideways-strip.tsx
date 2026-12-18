import { useEffect, useLayoutEffect, type RefObject } from "react"
import "./sideways-strip.css"

/**
 * Keeps a drawing wider than its room easy to move through: the strip that holds it says whether more of it lies
 * either way, which it shows as fading edges, and a mouse drags it along by any spot, as a map is moved. A press that
 * moves less than a few pixels stays a press; one that moves further slides the strip and is not taken as a press on
 * the match it ends on. The strip carries `data-sideways`.
 */
export function useSideways(
  strip: RefObject<HTMLElement | null>,
  /** What the strip shows: a new drawing is measured again. */
  drawing: unknown,
) {
  useLayoutEffect(() => {
    const box = strip.current
    if (!box) return
    let frame = 0
    const read = () => {
      frame = 0
      const room = box.scrollWidth - box.clientWidth
      const left = box.scrollLeft
      box.toggleAttribute("data-over", room > 1)
      box.toggleAttribute("data-more-before", room > 1 && left > 1)
      box.toggleAttribute("data-more-after", room > 1 && left < room - 1)
    }
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    read()
    box.addEventListener("scroll", ask, { passive: true })
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(ask)
    observer?.observe(box)
    if (box.firstElementChild) observer?.observe(box.firstElementChild)
    return () => {
      cancelAnimationFrame(frame)
      box.removeEventListener("scroll", ask)
      observer?.disconnect()
    }
  }, [strip, drawing])
  useEffect(() => {
    const box = strip.current
    if (!box) return
    let from: { x: number; left: number; pointer: number } | null = null
    let moved = false
    const down = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || box.scrollWidth <= box.clientWidth + 1) return
      if (event.target instanceof Element && event.target.closest("input, select, textarea, [contenteditable]")) return
      from = { x: event.clientX, left: box.scrollLeft, pointer: event.pointerId }
      moved = false
    }
    const move = (event: PointerEvent) => {
      if (!from || event.pointerId !== from.pointer) return
      const by = event.clientX - from.x
      if (!moved && Math.abs(by) < 6) return
      if (!moved) {
        moved = true
        box.setPointerCapture(event.pointerId)
        box.toggleAttribute("data-dragging", true)
      }
      box.scrollLeft = from.left - by
    }
    const up = () => {
      if (!from) return
      from = null
      if (!moved) return
      box.toggleAttribute("data-dragging", false)
      // The press that ends a drag is no press: it would open the match the pointer happens to rest on.
      const swallow = (event: MouseEvent) => {
        event.preventDefault()
        event.stopPropagation()
      }
      box.addEventListener("click", swallow, { capture: true, once: true })
      setTimeout(() => box.removeEventListener("click", swallow, { capture: true }), 0)
    }
    // A link or a picture would start the browser's own drag, which takes the pointer away from the strip.
    const keep = (event: DragEvent) => {
      if (box.scrollWidth > box.clientWidth + 1) event.preventDefault()
    }
    box.addEventListener("pointerdown", down)
    box.addEventListener("pointermove", move)
    box.addEventListener("pointerup", up)
    box.addEventListener("pointercancel", up)
    box.addEventListener("dragstart", keep)
    return () => {
      box.removeEventListener("pointerdown", down)
      box.removeEventListener("pointermove", move)
      box.removeEventListener("pointerup", up)
      box.removeEventListener("pointercancel", up)
      box.removeEventListener("dragstart", keep)
    }
  }, [strip])
}
