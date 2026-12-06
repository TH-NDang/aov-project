import { FIGHT_PLACES, fightPlace } from "@aov/ui/lib/fight-places"
import { DRAW_ORDER } from "../../model/fight-places"

const RIVER = FIGHT_PLACES.find((place) => place.code === "song")!.shape
const LANES = FIGHT_PLACES.filter((place) => place.kind === "lane")
const BASES = { BLUE: fightPlace("nha-xanh")!.shape, RED: fightPlace("nha-do")!.shape }

/**
 * The 5v5 battlefield in small with the place of a fight lit, dark in both themes as the game's own map is. A press on
 * an area or a lane chooses it; the names beside it do the same for the keyboard.
 */
export function FightMap({
  place,
  size,
  onPlace,
}: {
  place: string | null | undefined
  size: number
  onPlace: (code: string) => void
}) {
  const lit = fightPlace(place)
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="esp-fight-map" aria-hidden="true">
      <rect width="100" height="100" className="esp-fight-map-ground" />
      <path d={BASES.BLUE} data-side="BLUE" className="esp-fight-map-base" />
      <path d={BASES.RED} data-side="RED" className="esp-fight-map-base" />
      <path d={RIVER} className="esp-fight-map-river" />
      {LANES.map((lane) => (
        <path key={lane.code} d={lane.shape} className="esp-fight-map-lane" />
      ))}
      {DRAW_ORDER.map((entry) => (
        <path
          key={entry.code}
          d={entry.shape}
          className="esp-fight-map-place"
          data-kind={entry.kind}
          data-lit={entry.code === lit?.code || undefined}
          onClick={() => onPlace(entry.code)}
        >
          <title>{entry.name}</title>
        </path>
      ))}
    </svg>
  )
}
