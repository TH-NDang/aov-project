import { useCallback, useEffect, useRef, type RefObject } from "react"
import type { Soldier } from "@aov/ui/lib/map-march"
import type { MapPoint } from "@aov/ui/lib/battle-map"
import { blindBushes, CELLS, isSeen, lightOf, seersOf, sidesOf, type Statue, type Watch } from "@aov/ui/lib/map-sight"
import type { ReliefRenderer } from "./relief/gl-kit"

/** How long night takes to fall over the map and to go, in milliseconds. */
const DUSK = 380

/** The statues on the board, as map-statues.tsx draws them. */
const STATUES = "[data-statue]"
/** The sheet over the flat drawing (map-board.tsx). */
const DARK = ".wiki-map-dark"

/** What lies over a place that only the blue or only the red side sees, on the flat drawing. */
const ALONE = { blue: [64, 140, 255], red: [255, 88, 78] } as const

/** Lays the dark over the flat drawing, which has no light of its own, and a colour where one of two sides sees alone. */
function shade(canvas: HTMLCanvasElement | null | undefined, light: Uint8Array, other: Uint8Array) {
  const paint = canvas?.getContext("2d")
  if (!paint) return
  const sheet = paint.createImageData(CELLS, CELLS)
  for (const [cell, lit] of light.entries()) {
    const alone = lit - other[cell]!
    if (alone) sheet.data.set(alone > 0 ? ALONE.blue : ALONE.red, cell * 4)
    sheet.data[cell * 4 + 3] = Math.max(0.6 * (255 - Math.max(lit, other[cell]!)), 0.32 * Math.abs(alone))
  }
  paint.putImageData(sheet, 0, 0)
}

/**
 * Darkens what a side does not see and takes the enemy's soldiers off there, as the game does; with the sight of both
 * at once only what neither sees is dark, and everybody stays. `put` stands the soldiers of a moment on the board and
 * works the light out anew around them; `carry` does so for eyes on their way under the reader's finger, before anything
 * else hears of it.
 */
export function useSight(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  watch: Watch | null,
  redraw: () => void,
) {
  /** Whose sight it is, with the eyes where they are by now. */
  const watched = useRef<Watch | null>(null)
  const last = useRef<{ soldiers: readonly Soldier[]; seconds: number }>({ soldiers: [], seconds: 0 })
  const dark = useRef(0)

  const put = useCallback(
    (soldiers: readonly Soldier[], seconds: number) => {
      last.current = { soldiers, seconds }
      const now = watched.current
      if (!now) return renderer.current?.march(soldiers, seconds)
      const sights = sidesOf(now.view).map((side) => {
        const [seers, blind] = [seersOf(now, side, soldiers), blindBushes(now, side, soldiers)]
        return { side, light: lightOf(seers, blind), sees: (at: MapPoint) => isSeen(seers, blind, at) }
      })
      const [first, second = first] = sights
      renderer.current?.see([first!.light, second!.light], dark.current)
      if (!renderer.current) shade(stage.current?.querySelector<HTMLCanvasElement>(DARK), first!.light, second!.light)
      /** Whether the one side that looks does not see something of the other. Who looks for both sees all. */
      const isHidden = (side: string | undefined, at: MapPoint) =>
        now.view !== "BOTH" && side !== now.view && !sights[0]!.sees(at)
      renderer.current?.march(
        soldiers.filter((soldier) => !isHidden(soldier.side, soldier)),
        seconds,
      )
      for (const element of stage.current?.querySelectorAll<HTMLElement>(STATUES) ?? []) {
        const { statue, x, y } = element.dataset
        element.toggleAttribute("data-unseen", isHidden(statue, { x: Number(x), y: Number(y) }))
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
