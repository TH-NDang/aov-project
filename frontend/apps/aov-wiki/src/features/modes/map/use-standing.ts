import { useEffect, useRef, type RefObject } from "react"
import type { Standing } from "@aov/ui/lib/battle-map"
import type { ReliefRenderer, StandingFigure } from "./relief/gl-kit"

/** How much of a monster shows that has yet to come, or may stand in either pit. */
const UNSURE = 0.75

/** How long each monster of a random group shows before the next takes its turn, in milliseconds. */
const TURN = 2600
const FADE = 320

/** The figures of one turn: where the game picks one of several, each place shows another of them. */
const figuresAt = (standings: readonly Standing[], turn: number): StandingFigure[] =>
  standings.map(({ forms, spot, certain }, place) => ({
    code: forms[(turn + place) % forms.length]!.code,
    x: spot.x,
    y: spot.y,
    shown: certain ? 1 : UNSURE,
  }))

const same = (a: StandingFigure, b: StandingFigure) => a.code === b.code && a.x === b.x && a.y === b.y

/** Goes over from one set of figures to the next; what stays in its place does not blink. */
function between(from: readonly StandingFigure[], to: readonly StandingFigure[], share: number): StandingFigure[] {
  const leaving = from
    .filter((figure) => !to.some((next) => same(figure, next)))
    .map((figure) => ({ ...figure, shown: figure.shown * (1 - share) }))
  const staying = to.map((figure) => {
    const was = from.find((before) => same(figure, before))?.shown ?? 0
    return { ...figure, shown: was + (figure.shown - was) * share }
  })
  return [...leaving, ...staying]
}

/**
 * Stands the big monsters of the shown time on the relief. A group the game picks from at random takes turns, so it
 * reads as a chance and not as one certain monster; it holds still for readers who asked for less motion.
 */
export function useStanding(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  standings: readonly Standing[],
  redraw: () => void,
) {
  const shown = useRef<StandingFigure[]>([])
  useEffect(() => {
    if (!ready || !renderer.current) {
      shown.current = []
      return
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let frame = 0
    const show = (figures: StandingFigure[]) => {
      shown.current = figures
      renderer.current?.stand(figures)
      redraw()
    }
    const goTo = (next: StandingFigure[]) => {
      cancelAnimationFrame(frame)
      const from = shown.current
      if (still || !from.length) return show(next)
      const start = performance.now()
      const step = (now: number) => {
        const share = Math.min(1, (now - start) / FADE)
        show(share < 1 ? between(from, next, share) : next)
        if (share < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    goTo(figuresAt(standings, 0))
    let turn = 0
    const random = !still && standings.some(({ forms }) => forms.length > 1)
    const timer = random
      ? window.setInterval(() => {
          const box = stage.current?.getBoundingClientRect()
          if (document.hidden || !box || box.bottom < 0 || box.top > window.innerHeight) return
          goTo(figuresAt(standings, ++turn))
        }, TURN)
      : 0
    return () => {
      cancelAnimationFrame(frame)
      window.clearInterval(timer)
    }
  }, [stage, renderer, ready, standings, redraw])
}
