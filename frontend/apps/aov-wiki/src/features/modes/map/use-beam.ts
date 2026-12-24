import { useEffect, type RefObject } from "react"
import type { LitWay } from "@aov/ui/lib/map-roles"
import type { ReliefRenderer } from "./relief/gl-kit"

/** How long the light takes from the base to the place of the role, in milliseconds. */
const GROW = 850
/** Between two pictures of it, in milliseconds. */
const BEAT = 1000 / 31

/**
 * Shoots a light along the ground from the base to the place of the role the reader opened, with dashes to the places the
 * role could take instead, and keeps it flowing while it is to be seen; it lies still for readers who asked for less
 * motion.
 */
export function useBeam(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  ways: readonly LitWay[],
  redraw: () => void,
) {
  useEffect(() => {
    if (!ready || !renderer.current || !ways.length) return
    const drawn = renderer.current
    drawn.lay(ways)
    const start = performance.now()
    const show = (now: number, grown: number) => {
      drawn.flow(grown, (now - start) / 1000)
      redraw()
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    show(start, still ? 1 : 0)
    let frame = 0
    let last = start
    const step = (now: number) => {
      const box = stage.current?.getBoundingClientRect()
      if (box && box.bottom > 0 && box.top < window.innerHeight && now - last >= BEAT) {
        last = now
        const share = Math.min(1, (now - start) / GROW)
        show(now, 1 - (1 - share) ** 2)
      }
      frame = requestAnimationFrame(step)
    }
    if (!still) frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      drawn.lay([])
      redraw()
    }
  }, [stage, renderer, ready, ways, redraw])
}
