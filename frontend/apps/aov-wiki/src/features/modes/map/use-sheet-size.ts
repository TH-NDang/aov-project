import { useState, type CSSProperties, type PointerEvent } from "react"
import { isGrip } from "./use-card-place"

/** How much of the screen a drawer takes: its title and facts alone, the lower half, or nearly all of it. */
type Size = "low" | "half" | "tall"

/** The shares of the screen, as in map-card.css. */
const HALF = 0.54
const TALL = 0.86
/** Lower than this part of the low size, the drawer closes when let go. */
const SHUT = 0.55
const STILL = 6

/** How high the drawer is when only its title bar, the forms under it and the first facts show. */
function lowOf(drawer: HTMLElement) {
  const last = [".wiki-map-facts > :first-child", ".wiki-map-details-tabs", ".wiki-map-details-head"]
    .map((part) => drawer.querySelector(part))
    .find((part) => part)
  const top = drawer.getBoundingClientRect().top
  const text = drawer.querySelector(".wiki-map-details-body")?.scrollTop ?? 0
  return Math.min(window.innerHeight * 0.32, (last?.getBoundingClientRect().bottom ?? top + 90) - top + text + 14)
}

/**
 * Lets the reader pull a phone's drawer up to read more, or down to see the map under it; pulled further down it closes.
 * It keeps its size for the next place until it is closed.
 */
export function useSheetSize(open: boolean, onClose: () => void) {
  const [size, setSize] = useState<{ size: Size; low: number }>({ size: "half", low: 0 })
  if (!open && size.size !== "half") setSize({ size: "half", low: 0 })
  const height = { low: `${size.low}px`, half: undefined, tall: `${TALL * 100}dvh` }[size.size]

  const onPointerDownCapture = (event: PointerEvent<HTMLElement>) => {
    const target = event.target as Element
    const held = isGrip(target) || !!target.closest(".public-bottom-handle")
    if (!held && !(size.size === "low" && !target.closest("button, a"))) return
    // The drawer's own drag only closes it, so this one takes its place.
    event.stopPropagation()
    const drawer = event.currentTarget
    const from = { y: event.clientY, height: drawer.offsetHeight }
    const low = size.size === "low" ? size.low : lowOf(drawer)
    let pulled = false
    const heightAt = (y: number) => Math.min(window.innerHeight * TALL, Math.max(40, from.height + from.y - y))
    const move = (now: globalThis.PointerEvent) => {
      if (!pulled && Math.abs(now.clientY - from.y) < STILL) return
      pulled = true
      drawer.dataset.pulled = ""
      drawer.style.setProperty("--map-card-size", `${heightAt(now.clientY)}px`)
    }
    const end = (now: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", end)
      window.removeEventListener("pointercancel", end)
      delete drawer.dataset.pulled
      if (!pulled) return setSize((was) => (was.size === "low" ? { size: "half", low: 0 } : was))
      const at = heightAt(now.clientY)
      if (at < low * SHUT) return onClose()
      const sizes: [Size, number][] = [
        ["low", low],
        ["half", window.innerHeight * HALF],
        ["tall", window.innerHeight * TALL],
      ]
      const [next] = sizes.reduce((best, each) => (Math.abs(each[1] - at) < Math.abs(best[1] - at) ? each : best))
      if (next === "half") drawer.style.removeProperty("--map-card-size")
      else drawer.style.setProperty("--map-card-size", next === "low" ? `${low}px` : `${TALL * 100}dvh`)
      setSize({ size: next, low })
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", end)
    window.addEventListener("pointercancel", end)
  }
  return { size: size.size, style: { "--map-card-size": height } as CSSProperties, onPointerDownCapture }
}
