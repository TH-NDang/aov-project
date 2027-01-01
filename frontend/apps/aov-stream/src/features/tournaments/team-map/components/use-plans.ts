import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { placesOf, type LandPlan } from "../model/land-plan.ts"
import { LAND_CODES, type LandCode } from "../model/team-influence.ts"
import type { PlanBook } from "../model/plan-book.ts"

/** Lets the browser paint and answer before the next piece of work. */
const breath = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * The plans of a year. A country is worked out at a time, so the page never stops for long: the first year shows each as
 * soon as it is ready, the one of the reader `first`, and a later one takes the place of the year on show only once it is
 * whole.
 */
export function usePlans(
  book: PlanBook | null | undefined,
  year: number | null,
  first?: LandCode | null,
): ReadonlyMap<LandCode, LandPlan> {
  const [plans, setPlans] = useState<ReadonlyMap<LandCode, LandPlan>>(new Map())
  const leading = useRef(first)
  useLayoutEffect(() => {
    leading.current = first
  })
  useEffect(() => {
    if (!book || !year) return
    let left = false
    void (async () => {
      const next = new Map<LandCode, LandPlan>()
      for (const code of [...LAND_CODES].sort((a, b) => +(b === leading.current) - +(a === leading.current))) {
        await breath()
        if (left) return
        const plan = book.plan(year, code)
        placesOf(plan)
        next.set(code, plan)
        setPlans((shown) => (shown.size < LAND_CODES.length ? new Map([...shown, [code, plan]]) : shown))
      }
      setPlans(next)
    })()
    return () => {
      left = true
    }
  }, [book, year])
  return plans
}
