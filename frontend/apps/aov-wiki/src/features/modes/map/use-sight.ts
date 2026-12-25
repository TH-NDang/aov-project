import { useCallback, useEffect, useRef, type RefObject } from "react"
import type { Besieged, Soldier } from "@aov/ui/lib/map-march"
import type { Side } from "@aov/ui/lib/battle-map"
import { CELLS, coverAt, looksOf, sharedLight, type Statue, type Watch } from "@aov/ui/lib/map-sight"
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
  const sheet = paint.createImageData(CELLS, CELLS)
  for (const [cell, lit] of light.entries()) sheet.data[cell * 4 + 3] = 0.6 * (255 - lit)
  paint.putImageData(sheet, 0, 0)
}

/**
 * Darkens what neither side sees while there is fog, and marks the heroes the enemy sees and those a bush hides, as
 * `data-cover`. `put` stands the soldiers of a moment on the board and works both out anew around them, so the light
 * walks with them; `carry` does so for a hero on its way under the reader's finger, before anything else hears of it.
 */
export function useSight(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  watch: Watch,
  fog: boolean,
  redraw: () => void,
) {
  /** What there is to see from, with the heroes where they are by now. */
  const watched = useRef({ watch, fog })
  const last = useRef<Parameters<ReliefRenderer["march"]>>([[], 0, []])
  const dark = useRef(0)

  const put = useCallback(
    (soldiers: readonly Soldier[], seconds: number, besieged: readonly Besieged[]) => {
      last.current = [soldiers, seconds, besieged]
      renderer.current?.march(soldiers, seconds, besieged)
      const now = watched.current
      if (!now.fog && !now.watch.statues.length) return
      const looks = looksOf(now.watch, soldiers)
      if (now.fog) {
        const light = sharedLight(looks)
        if (renderer.current) renderer.current.see(light, dark.current)
        else shade(stage.current?.querySelector<HTMLCanvasElement>(DARK), light)
      }
      for (const element of stage.current?.querySelectorAll<HTMLElement>(STATUES) ?? []) {
        const { statue, x, y } = element.dataset
        const cover = coverAt(now.watch, looks, statue as Side, { x: Number(x), y: Number(y) })
        if (cover) element.dataset.cover = cover
        else delete element.dataset.cover
      }
    },
    [stage, renderer],
  )

  useEffect(() => {
    if (!ready) return
    watched.current = { watch, fog }
    put(...last.current)
    const [from, to] = [dark.current, fog ? 1 : 0]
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
  }, [renderer, ready, watch, fog, put, redraw])

  const carry = useCallback(
    (statues: readonly Statue[]) => {
      watched.current = { ...watched.current, watch: { ...watched.current.watch, statues } }
      put(...last.current)
    },
    [put],
  )
  return { put, carry }
}
