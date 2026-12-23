import { useEffect, useRef, type RefObject } from "react"
import type { ReliefRenderer } from "./relief/gl-kit"

/** How long a tower takes to fall or rise and a monster to come or go, in milliseconds. */
const CHANGE = 650

/** Takes the towers and the jungle monsters at some places off the relief, and brings them back. */
export function useThinned(
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  absent: ReadonlySet<string>,
  redraw: () => void,
) {
  /** How much of each place was left when last drawn; one that is not named is whole. */
  const shown = useRef<ReadonlyMap<string, number>>(new Map())
  const drawnBy = useRef<ReliefRenderer | null>(null)
  useEffect(() => {
    if (!ready || !renderer.current) return
    // The first picture of a look shows the map as it is by then and lets nothing fall.
    const first = drawnBy.current !== renderer.current
    drawnBy.current = renderer.current
    const from = shown.current
    const places = new Set([...from.keys(), ...absent])
    const show = (share: number) => {
      const left = [...places].map((ref) => {
        const was = from.get(ref) ?? 1
        return [ref, was + ((absent.has(ref) ? 0 : 1) - was) * share] as const
      })
      shown.current = new Map(left.filter(([, much]) => much < 1))
      renderer.current?.thin(shown.current)
      redraw()
    }
    if (first || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return show(1)
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const share = Math.min(1, (now - start) / CHANGE)
      show(share)
      if (share < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [renderer, ready, absent, redraw])
}
