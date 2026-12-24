import type { ReactNode } from "react"
import { Dialog, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { walkSpot, type MapContent, type MapPoint, type Resolved } from "@aov/ui/lib/battle-map"
import { litWays, type Role } from "@aov/ui/lib/map-roles"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { MapDetails, pictureOf } from "./map-details"
import { PATROL_BOSS } from "./map-layer-model"
import { MiniMap } from "./map-mini"
import "./map-reader.css"

/** The name of what a reference leads to. */
export const nameOf = (chosen: Resolved): readonly [vi: string, en: string] => {
  if (chosen.kind === "object" && chosen.patrol) return PATROL_BOSS
  const { name } = chosen.kind === "object" ? chosen.object : chosen.kind === "area" ? chosen.area : chosen.lane
  return [name, name]
}

/** Where a thing stands on the map: the one spot that was chosen, or every place it has. */
export const spotsOf = (chosen: Resolved): readonly (MapPoint & { side?: string | null })[] => {
  if (chosen.kind !== "object") return []
  if (chosen.patrol) return [walkSpot(chosen.patrol)]
  return chosen.spot ? [chosen.spot] : chosen.head.positions
}

/**
 * The text of an entry of the list, over the page the reader is on: a dialog on wide screens and a drawer on phones,
 * with the map made small beside the texts to show where the thing stands. Closing it leaves the list where it was.
 */
export function MapReader({
  content,
  images,
  chosen,
  roles,
  onPick,
  onClose,
  onShow,
  ground,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  chosen: Resolved | null
  /** The roles of the map, for the ways of the one being read. */
  roles: readonly Role[]
  onPick: (ref: string) => void
  onClose: () => void
  /** Goes up to the board, at the chosen place. */
  onShow: () => void
  /** The board's ground from above, for the small map; without it the flat drawing. */
  ground?: ReactNode
}) {
  const text = useWikiText()
  const role = chosen?.kind === "lane" && roles.find(({ lane }) => lane === chosen.lane)
  const spots = role ? role.spots.map(({ place }) => place) : chosen ? spotsOf(chosen) : []
  const somewhere = !!chosen && (spots.length > 0 || chosen.kind !== "object")
  return (
    <Dialog open={!!chosen} onOpenChange={(open) => !open && onClose()} historyEntry={false}>
      <DialogContent className="wiki-map-reader" aria-describedby={undefined}>
        {chosen && (
          <>
            <DialogTitle className="sr-only">{text(...nameOf(chosen))}</DialogTitle>
            <MapDetails
              content={content}
              images={images}
              chosen={chosen}
              onPick={onPick}
              others
              aside={
                somewhere && (
                  <button
                    type="button"
                    className="wiki-map-reader-where"
                    data-beside={pictureOf(chosen, images) ? "picture" : "texts"}
                    onClick={onShow}
                  >
                    <MiniMap
                      content={content}
                      images={images}
                      spots={spots}
                      highlightArea={chosen.kind === "area" ? chosen.area : null}
                      highlightLane={chosen.kind === "lane" ? chosen.lane : null}
                      ways={role ? litWays(role) : undefined}
                      ground={ground}
                    />
                    <span>{text("Xem trên bản đồ", "Show on the map")}</span>
                  </button>
                )
              }
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
