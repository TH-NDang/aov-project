import type { CSSProperties, MouseEvent } from "react"
import { GroundMark, MapGlyph, PatrolMark } from "@aov/ui/components/battle-map-glyph"
import { clock, type Category, type MapObject, type Marker } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { eitherPlace, momentName, type Sign } from "./map-layer-model"
import { placed } from "./map-names"
import "./map-marker.css"

/** A marker's icon: the uploaded one when Admin set it, otherwise the Wiki's drawing. */
export function ObjectIcon({
  object,
  images,
  size,
}: {
  object: MapObject
  images: Record<string, ModeImage>
  size: number
}) {
  const icon = object.iconAssetId ? images[object.iconAssetId] : undefined
  return icon ? (
    <img className="wiki-map-icon-picture" src={icon.url} alt="" width={size} height={size} loading="lazy" />
  ) : (
    <MapGlyph glyph={object.glyph} size={size} />
  )
}

/** The icon of a sign, in the list of what the map shows and on the line of the match. */
export function SignIcon({
  sign: { mark, object },
  images,
  size,
}: {
  sign: Sign
  images: Record<string, ModeImage>
  size: number
}) {
  if (mark === "patrol") return <PatrolMark size={size} />
  if (mark === "random") return <MapGlyph glyph="BOSS" size={size} />
  if (mark) return <GroundMark of={mark} size={size} />
  return object && <ObjectIcon object={object} images={images} size={size} />
}

/** How high over the ground each kind's marker floats, in percent of the map, so what stands there stays in view. */
export const PIN: Record<Category, number> = { STRUCTURE: 6.4, EPIC: 6.6, MONSTER: 3.6, MINION: 3, MECHANIC: 2.2 }

/** How far along the fan a marker sits when several share a place, 0 for one alone. */
const spreadOf = (marker: Marker) => marker.stack - (marker.stackSize - 1) / 2

/** The button at one place of the map: what stands there, or a sign with the time of what comes there later. */
export function MapMarker({
  marker,
  face,
  title,
  hint,
  images,
  dim,
  lit,
  bare,
  called,
  fallen,
  chosen,
  onPick,
}: {
  marker: Marker
  /** What stands there, or null for one of several at random. */
  face: MapObject | null
  title: string
  /** What a press does, where that is more than opening its card. */
  hint?: string | null
  images: Record<string, ModeImage>
  dim?: boolean
  /** A list entry under the pointer names it. */
  lit: boolean
  /** Its figure says it all, so the icon waits for the pointer. */
  bare: boolean
  /** A note speaks of it. */
  called: boolean
  fallen: boolean
  chosen: boolean
  onPick: (event: MouseEvent<HTMLElement>) => void
}) {
  const text = useWikiText()
  const { object, spot, later } = marker
  const walks = "patrol" in marker
  const big = object.category === "EPIC"
  const waits = later != null
  const place = waits ? eitherPlace(object, text("hoặc", "or")) : spot.label
  const from = waits ? text(...momentName(later)).toLowerCase() : null
  return (
    // A big monster's name is already written beside it.
    <WikiTip title={title} line={[place, from].filter(Boolean).join(", ")} hint={hint} disabled={big && !waits}>
      <button
        type="button"
        className="wiki-map-marker"
        data-category={object.category}
        data-side={spot.side ?? undefined}
        data-later={waits || undefined}
        data-dim={dim || undefined}
        data-glow={lit || undefined}
        data-bare={bare || undefined}
        data-called={called || undefined}
        data-ref={marker.ref}
        data-fallen={fallen || undefined}
        aria-pressed={chosen}
        aria-label={[title, place, from].filter(Boolean).join(", ")}
        style={{ "--spread": spreadOf(marker) } as CSSProperties}
        onClick={onPick}
        data-walks={walks ? "" : undefined}
        {...placed(spot, PIN[object.category], big && !walks)}
      >
        <i className="wiki-map-marker-stem" />
        <span className="wiki-map-marker-face">
          {face ? (
            <ObjectIcon object={face} images={images} size={16} />
          ) : walks ? (
            <PatrolMark size={16} />
          ) : (
            <MapGlyph glyph="BOSS" size={16} />
          )}
          {waits && <em>{clock(later)}</em>}
        </span>
      </button>
    </WikiTip>
  )
}
