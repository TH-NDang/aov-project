import { useMemo } from "react"
import type { CompetitionScene, CompetitionView } from "@aov/community-contracts"
import { useNow } from "../../../../lib/use-now"
import { keptBook, type PlanBook } from "../model/plan-book"

const DAY = 24 * 60 * 60 * 1000

/** The map of every year as it stands at the end of today, null until both lists are here. */
export function usePlanBook(
  views: readonly CompetitionView[] | undefined,
  scene: CompetitionScene | undefined,
): PlanBook | null {
  const today = Math.floor(useNow() / DAY)
  return useMemo(() => (views && scene ? keptBook(views, scene, (today + 1) * DAY - 1) : null), [views, scene, today])
}
