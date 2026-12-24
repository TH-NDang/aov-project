import { useMemo, useRef, useState, type PointerEvent } from "react"

/** A press that moves less than this leaves the card beside its place, in pixels. */
const STILL = 4
/** How far a card keeps from the edges of the stage, in pixels. */
const EDGE = 12
/** How much of its top stays in the stage when it is dragged down, so its title bar can always be reached. */
const REACH = 96

/** What a card is dragged by: its title bar, but not the buttons on it. */
export const isGrip = (target: Element) =>
  !!target.closest(".wiki-map-details-head") && !target.closest("button, a, input")

/**
 * Lets the reader drag a floating card by its title bar. It then stays where it was put, whatever is chosen next, until
 * it is closed. `anchor` stands for the card's top left corner; the title bar never leaves the stage, but the text may
 * hang out below it.
 */
export function useCardPlace(open: boolean, stage: HTMLElement | null) {
  const [put, setPut] = useState(false)
  /** The top left corner the reader asked for, from that of the stage, and the card itself. */
  const corner = useRef({ x: 0, y: 0 })
  const card = useRef<HTMLElement | null>(null)
  if (!open && put) setPut(false)

  const anchor = useMemo(() => {
    const getBoundingClientRect = () => {
      const box = stage?.getBoundingClientRect() ?? new DOMRect()
      const width = card.current?.offsetWidth ?? 0
      const hold = (at: number, low: number, high: number) => Math.max(low, Math.min(high, at))
      const x = hold(box.left + corner.current.x, box.left + EDGE, box.right - EDGE - width)
      const y = hold(box.top + corner.current.y, box.top + EDGE, box.bottom - REACH)
      return new DOMRect(x, y, 0, 0)
    }
    return { current: { getBoundingClientRect } }
  }, [stage])

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button || !stage || !isGrip(event.target as Element)) return
    const element = event.currentTarget
    card.current = element
    const box = element.getBoundingClientRect()
    const from = { x: event.clientX, y: event.clientY }
    let dragging = false
    // Held from the press on, so a quick pull that leaves the card at once still moves it.
    element.setPointerCapture(event.pointerId)
    const move = (now: globalThis.PointerEvent) => {
      if (now.pointerId !== event.pointerId) return
      const [dx, dy] = [now.clientX - from.x, now.clientY - from.y]
      if (!dragging && Math.hypot(dx, dy) < STILL) return
      const { left, top } = stage.getBoundingClientRect()
      corner.current = { x: box.left - left + dx, y: box.top - top + dy }
      if (dragging) return
      dragging = true
      element.dataset.dragging = ""
      setPut(true)
    }
    const end = (now: globalThis.PointerEvent) => {
      if (now.pointerId !== event.pointerId) return
      delete element.dataset.dragging
      element.removeEventListener("pointermove", move)
      element.removeEventListener("pointerup", end)
      element.removeEventListener("pointercancel", end)
    }
    element.addEventListener("pointermove", move)
    element.addEventListener("pointerup", end)
    element.addEventListener("pointercancel", end)
  }
  return { put, anchor, onPointerDown }
}
