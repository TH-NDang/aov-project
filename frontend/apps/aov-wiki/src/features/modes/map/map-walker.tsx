import type { Marker } from "@aov/ui/lib/battle-map"
import { PIN } from "./map-marker"
import { placed } from "./map-names"
import { SPARKS } from "./use-patrol"
import "./map-walker.css"

/**
 * What goes over the board with a monster on patrol beside its marker: its name or the note about it, and for a leap the
 * two gates with the light that flies from one to the other. `usePatrol` moves all of it.
 */
export function MapWalker({
  marker: { spot },
  name,
  note,
  dim,
}: {
  marker: Marker
  name: string
  /** What the open mark of the match says of it, in place of its name. */
  note?: string
  dim?: boolean
}) {
  return (
    <>
      <i className="wiki-map-walker-gate" data-walks="from" {...placed(spot)} />
      <i className="wiki-map-walker-gate" data-walks="to" {...placed(spot)} />
      {Array.from({ length: SPARKS }, (_, index) => (
        <i key={index} className="wiki-map-walker-spark" data-walks={index} {...placed(spot, PIN.EPIC)} />
      ))}
      <span
        className="wiki-map-walker-name"
        data-walks=""
        data-note={note ? "" : undefined}
        data-dim={dim || undefined}
        aria-hidden="true"
        {...placed(spot, PIN.EPIC)}
      >
        {note ?? name}
      </span>
    </>
  )
}
