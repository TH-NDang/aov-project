import { createContext, useContext } from "react"
import { Waves } from "lucide-react"
import { MapGlyph } from "@aov/ui/components/battle-map-glyph"
import type { FightPlace } from "../../model/fight-places"

/**
 * The game's own icon of each fight place, by its code, as uploaded to the Wiki's battlefield map. The page supplies it;
 * without it each place shows the Wiki's drawn symbol.
 */
export const PlaceArt = createContext<Partial<Record<string, string>>>({})

/** The icon of a place on a dark disc, ringed in the colour of the team a jungle or a base belongs to. */
export function PlaceIcon({ place, size = 20 }: { place: FightPlace; size?: number }) {
  const art = useContext(PlaceArt)
  const icon = art[place.code]
  return (
    <span className="esp-place-icon" data-side={place.side} style={{ width: size, height: size }} aria-hidden="true">
      {icon ? (
        <img src={icon} alt="" />
      ) : place.icon === "river" ? (
        <Waves size={Math.round(size * 0.6)} />
      ) : (
        <MapGlyph glyph={place.icon.glyph} size={Math.round(size * 0.62)} />
      )}
    </span>
  )
}
