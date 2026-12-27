import { useEffect, useRef, type RefObject } from "react"
import { LAND_CODES, type LandCode } from "../../../lib/team-influence.ts"
import type { LandPlan } from "../model/land-plan.ts"
import { pictureBetween, pictureOf, type ShownTerritory } from "../model/map-picture.ts"

/** How long the borders take from one year to another. */
export const MOVE = 900

type Lands = ReadonlyMap<LandCode, ShownTerritory[]>

/**
 * What the map draws of its countries, kept in a ref for the painter. Plans that take the place of others move the borders
 * there; the first ones show at once. `redraw` is asked for each change.
 */
export function useMapLands(plans: ReadonlyMap<LandCode, LandPlan>, redraw: () => void): RefObject<Lands> {
  const lands = useRef<Lands>(new Map())
  const last = useRef<ReadonlyMap<LandCode, LandPlan>>(new Map())
  useEffect(() => {
    const before = last.current
    last.current = plans
    const rest = () => {
      lands.current = new Map([...plans].map(([code, plan]) => [code, pictureOf(plan)]))
      redraw()
    }
    const whole = LAND_CODES.every((code) => before.has(code) && plans.has(code))
    if (!whole || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return rest()
    let frame = 0
    let start = 0
    const turn = (now: number) => {
      start ||= now
      const part = (now - start) / MOVE
      if (part >= 1) return rest()
      const eased = part < 0.5 ? 2 * part * part : 1 - (-2 * part + 2) ** 2 / 2
      lands.current = new Map([...plans].map(([code, plan]) => [code, pictureBetween(before.get(code)!, plan, eased)]))
      redraw()
      frame = requestAnimationFrame(turn)
    }
    frame = requestAnimationFrame(turn)
    return () => cancelAnimationFrame(frame)
  }, [plans, redraw])
  return lands
}
