import { grownAt, type MapContent } from "@aov/ui/lib/battle-map"

/** The mode whose map tournament games are played on. */
export const TOURNAMENT_MODE = "5v5"

/** Whether Caesar or the dragon taken at a second of its game had grown, from when the map of its mode says it grows. */
export const grownOn =
  (content: Pick<MapContent, "objects"> | null | undefined) =>
  (objective: string, at: number | null | undefined): boolean => {
    const from = grownAt(objective, content)
    return at != null && from != null && at >= from
  }
