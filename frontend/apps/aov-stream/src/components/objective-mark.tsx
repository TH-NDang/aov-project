import type { CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import type { ObjectiveKind, Side } from "@aov/community-contracts"
import { MapGlyph } from "@aov/ui/components/battle-map-glyph"
import { OBJECTIVE_GLYPHS, objectiveIcons } from "@aov/ui/lib/battle-map"
import { placeIcons, type FightPlace } from "@aov/ui/lib/fight-places"
import { battleMapQuery, TOURNAMENT_MODE } from "../lib/battle-map-api"
import { StreamIcon } from "./stream-icon"
import "./objective-mark.css"

/**
 * The sign of an objective taken in a game: the game's own icon of Caesar, the dragon, a tower or the base, as uploaded
 * to the Wiki's battlefield map, on a dark disc because game icons are light. Until the map is read, or where it has no
 * icon, the Wiki's drawn symbol stands on the same disc. Any other objective is a flag. Given the `side` of the team
 * that took it, the disc is ringed in that side's colour.
 */
export function ObjectiveMark({
  objective,
  size,
  side,
}: {
  objective: ObjectiveKind
  size: number
  side?: Side | null
}) {
  const map = useQuery(battleMapQuery(TOURNAMENT_MODE))
  if (objective === "OTHER") return <StreamIcon name="flag" size={size} />
  const icon = map.data ? objectiveIcons(map.data.content, map.data.images)[objective] : undefined
  return (
    <span
      className="hub-objective"
      data-side={side ?? undefined}
      style={{ "--size": `${size + 4}px` } as CSSProperties}
      aria-hidden="true"
    >
      {icon ? <img src={icon} alt="" /> : <MapGlyph glyph={OBJECTIVE_GLYPHS[objective]} size={size - 2} />}
    </span>
  )
}

/**
 * The sign of a place of the battlefield where a fight happened, on the same dark disc: the game's icon of what stands
 * there (the monster of a den or a jungle, a tower of a lane, the base), or waves for the river. A jungle or a base is
 * ringed in the colour of the side it belongs to.
 */
export function PlaceMark({ place, size }: { place: FightPlace; size: number }) {
  const map = useQuery(battleMapQuery(TOURNAMENT_MODE))
  const icon = map.data ? placeIcons(map.data.content, map.data.images)[place.code] : undefined
  return (
    <span
      className="hub-objective"
      data-side={place.side}
      style={{ "--size": `${size + 4}px` } as CSSProperties}
      aria-hidden="true"
    >
      {icon ? (
        <img src={icon} alt="" />
      ) : place.icon === "river" ? (
        <StreamIcon name="waves" size={size - 4} />
      ) : (
        <MapGlyph glyph={place.icon.glyph} size={size - 2} />
      )}
    </span>
  )
}
