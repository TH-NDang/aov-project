import { useCallback, useEffect, useRef, type RefObject } from "react"
import type { Soldier } from "@aov/ui/lib/map-march"
import { blindBushes, CELLS, isSeen, lightOf, seersOf, type Statue, type Watch } from "@aov/ui/lib/map-sight"
import type { ReliefRenderer } from "./relief/gl-kit"

/** How long night takes to fall over the map and to go, in milliseconds. */
const DUSK = 380

/** The statues on the board, as map-statues.tsx draws them. */
const STATUES = "[data-statue]"
/** The sheet over the flat drawing (map-board.tsx). */
const DARK = ".wiki-map-dark"

/** Lays the dark over the flat drawing, which has no light of its own. */
function shade(canvas: HTMLCanvasElement | null | undefined, light: Uint8Array) {
  const paint = canvas?.getContext("2d")
  if (!paint) return
  const dark = paint.createImageData(CELLS, CELLS)
  for (const [cell, lit] of light.entries()) dark.data[cell * 4 + 3] = 0.6 * (255 - lit)
  paint.putImageData(dark, 0, 0)
}

/**
 * Darkens what a side does not see and takes the enemy's soldiers off there, as the game does. `put` stands the soldiers
 * of a moment on the board and works the light out anew around them; `carry` does so for heroes on their way under the
 * reader's finger, before anything else hears of it.
 */
export function useSight(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  watch: Watch | null,
  redraw: () => void,
) {
  /** Whose sight it is, with the heroes where they are by now. */
  const watched = useRef<Watch | null>(null)
  const last = useRef<{ soldiers: readonly Soldier[]; seconds: number }>({ soldiers: [], seconds: 0 })
  const dark = useRef(0)

  const put = useCallback(
    (soldiers: readonly Soldier[], seconds: number) => {
      last.current = { soldiers, seconds }
      const now = watched.current
      if (!now) return renderer.current?.march(soldiers, seconds)
      const seers = seersOf(now, soldiers)
      const blind = blindBushes(now, soldiers)
      const light = lightOf(seers, blind)
      renderer.current?.see(light, dark.current)
      if (!renderer.current) shade(stage.current?.querySelector<HTMLCanvasElement>(DARK), light)
      renderer.current?.march(
        soldiers.filter((soldier) => soldier.side === now.side || isSeen(seers, blind, soldier)),
        seconds,
      )
      for (const element of stage.current?.querySelectorAll<HTMLElement>(STATUES) ?? []) {
        const { statue, x, y } = element.dataset
        element.toggleAttribute(
          "data-unseen",
          statue !== now.side && !isSeen(seers, blind, { x: Number(x), y: Number(y) }),
        )
      }
    },
    [stage, renderer],
  )

  useEffect(() => {
    if (!ready) return
    watched.current = watch
    put(last.current.soldiers, last.current.seconds)
    if (!watch) for (const one of stage.current?.querySelectorAll(STATUES) ?? []) one.removeAttribute("data-unseen")
    const [from, to] = [dark.current, watch ? 1 : 0]
    const show = (share: number) => {
      dark.current = from + (to - from) * share
      renderer.current?.see(null, dark.current)
      redraw()
    }
    if (from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return show(1)
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const share = Math.min(1, Math.max(0, (now - start) / DUSK))
      show(share)
      if (share < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [stage, renderer, ready, watch, put, redraw])

  const carry = useCallback(
    (statues: readonly Statue[]) => {
      if (watched.current) watched.current = { ...watched.current, statues }
      put(last.current.soldiers, last.current.seconds)
    },
    [put],
  )
  return { put, carry }
}
