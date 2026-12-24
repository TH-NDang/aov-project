import type { ReactNode } from "react"
import type { MapArea, MapContent, MapLane, MapPoint } from "@aov/ui/lib/battle-map"
import type { LitWay } from "@aov/ui/lib/map-roles"
import type { ModeImage } from "../auto-chess-model"
import { MapGround } from "./map-ground"
import "./map-mini.css"

/** The small map beside a text: the whole ground from straight above, with where the thing stands marked. */
export function MiniMap({
  content,
  images,
  spots,
  highlightArea = null,
  highlightLane = null,
  ways,
  ground,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  spots: readonly (MapPoint & { side?: string | null })[]
  highlightArea?: MapArea | null
  highlightLane?: MapLane | null
  /** The ways of that lane's role from its base. */
  ways?: readonly LitWay[]
  /** A picture of the ground in place of the flat drawing; a lane or an area is only lit on the drawing. */
  ground?: ReactNode
}) {
  const drawn = !ground || !!highlightArea || !!highlightLane
  return (
    <div className="wiki-map-mini" aria-hidden="true">
      {drawn ? (
        <MapGround
          content={content}
          images={images}
          highlightArea={highlightArea}
          highlightLane={highlightLane}
          ways={ways}
        />
      ) : (
        ground
      )}
      {spots.map((spot, index) => (
        <i key={index} data-side={spot.side ?? undefined} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} />
      ))}
    </div>
  )
}
