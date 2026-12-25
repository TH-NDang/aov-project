import { useMemo } from "react"
import type { MapContent } from "@aov/ui/lib/battle-map"
import { fightsAt, type LaneFight } from "@aov/ui/lib/map-fights"
import { departures } from "@aov/ui/lib/map-waves"
import type { Battle } from "./use-battle"

const NONE: readonly LaneFight[] = []

/** Where the soldiers of every lane fight around a time of the match, reckoned anew with each wave; none when not shown. */
export function useFights(
  content: MapContent,
  { lanes, fallen, clearers, kills }: Battle,
  seconds: number,
  shown: boolean,
): readonly LaneFight[] {
  const wave = departures(content, seconds, 1)[0] ?? 0
  return useMemo(
    () => (shown ? fightsAt({ content, lanes, fallen, clearers, kills }, wave) : NONE),
    [content, lanes, fallen, clearers, kills, wave, shown],
  )
}
