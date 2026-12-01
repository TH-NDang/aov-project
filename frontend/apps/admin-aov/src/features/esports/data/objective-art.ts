import { useQuery } from "@tanstack/react-query"
import { objectiveIcons, type MapContent, type MapObjective } from "@aov/ui/lib/battle-map"
import { gameModeApi, gameModeKeys } from "@/features/game-modes/game-mode-api"
import { FIGHT_PLACES } from "../model/fight-places"

/** The mode whose battlefield map holds the game icons of the objectives and fight places a match records. */
const OBJECTIVE_MODE = "5v5"

/** Game icons of the map: by objective, and by the code of a fight place. */
export type MapArt = {
  objectives: Partial<Record<MapObjective, string>>
  places: Partial<Record<string, string>>
}

/** The icon of the map object that stands for each fight place, where the map has one. */
export function placeIcons(
  content: Pick<MapContent, "objects">,
  images: Readonly<Record<string, { url: string } | undefined>>,
): Partial<Record<string, string>> {
  const icons: Partial<Record<string, string>> = {}
  for (const place of FIGHT_PLACES) {
    if (place.icon === "river") continue
    const { object } = place.icon
    const asset = content.objects.find((entry) => entry.code === object)?.iconAssetId
    const url = asset ? images[asset]?.url : undefined
    if (url) icons[place.code] = url
  }
  return icons
}

/**
 * The game icons of the recorded objectives and fight places, read from the 5v5 battlefield map as Admin last saved
 * it. Nothing while it loads, or for an editor without access to game modes: the icons then fall back to the Wiki's
 * drawn symbols.
 */
export function useMapArt(): MapArt {
  const art = useQuery({
    // Under the game modes' prefix, so publishing the map refreshes these icons too.
    queryKey: gameModeKeys.objectiveArt(OBJECTIVE_MODE),
    queryFn: async ({ signal }): Promise<MapArt> => {
      const mode = (await gameModeApi.list(signal)).find((summary) => summary.code === OBJECTIVE_MODE)
      if (!mode?.map) return NONE
      const map = await gameModeApi.map(mode.id, signal)
      return { objectives: objectiveIcons(map.content, map.images), places: placeIcons(map.content, map.images) }
    },
    staleTime: 30 * 60_000,
    retry: false,
  })
  return art.data ?? NONE
}

const NONE: MapArt = { objectives: {}, places: {} }
