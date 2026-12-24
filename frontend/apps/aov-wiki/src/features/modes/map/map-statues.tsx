import { useRef, type KeyboardEvent, type PointerEvent } from "react"
import { SIDE_NAMES, type MapPoint } from "@aov/ui/lib/battle-map"
import type { Statue } from "@aov/ui/lib/map-sight"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiText } from "../../../context/wiki-context"
import type { HeroListItem } from "../../../lib/hero-api"
import { placed } from "./map-names"
import "./map-statues.css"

/** The heroes by their codes, for the names and pictures of the statues. */
export type HeroesByCode = ReadonlyMap<string, HeroListItem>

/** How far a key moves a statue, in pixels of the board. */
const STEP = 10
const STEPS: Partial<Record<string, MapPoint>> = {
  ArrowLeft: { x: -STEP, y: 0 },
  ArrowRight: { x: STEP, y: 0 },
  ArrowUp: { x: 0, y: -STEP },
  ArrowDown: { x: 0, y: STEP },
}

/**
 * The heroes the reader has put on the map, each a statue on a foot in the colour of its side. A statue is dragged to
 * another place, or moved with the arrow keys; while it is carried only the board hears of it.
 */
export function MapStatues({
  statues,
  heroes,
  footOf,
  groundAt,
  onCarry,
  onMove,
  onRemove,
}: {
  statues: readonly Statue[]
  heroes: HeroesByCode
  /** Where a place of the map shows, in pixels of the board, and the place that shows there. */
  footOf: (place: MapPoint) => MapPoint | null
  groundAt: (at: MapPoint) => MapPoint | null
  /** All of them with the one that is carried where it is by now. */
  onCarry: (statues: readonly Statue[]) => void
  onMove: (statue: Statue, to: MapPoint) => void
  onRemove: (statue: Statue) => void
}) {
  const text = useWikiText()
  const carried = useRef<{ from: MapPoint; foot: MapPoint; to: MapPoint | null } | null>(null)

  const lift = (event: PointerEvent<HTMLElement>, statue: Statue) => {
    const foot = footOf(statue)
    if (event.button || !foot) return
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.dataset.carried = ""
    carried.current = { from: { x: event.clientX, y: event.clientY }, foot, to: null }
  }
  const carry = (event: PointerEvent<HTMLElement>, statue: Statue) => {
    const way = carried.current
    if (!way) return
    const to = groundAt({ x: way.foot.x + event.clientX - way.from.x, y: way.foot.y + event.clientY - way.from.y })
    if (!to) return
    way.to = { x: Math.max(0, Math.min(100, to.x)), y: Math.max(0, Math.min(100, to.y)) }
    event.currentTarget.dataset.x = String(way.to.x)
    event.currentTarget.dataset.y = String(way.to.y)
    onCarry(statues.map((one) => (one === statue ? { ...one, ...way.to } : one)))
  }
  const drop = (event: PointerEvent<HTMLElement>, statue: Statue) => {
    delete event.currentTarget.dataset.carried
    const to = carried.current?.to
    carried.current = null
    if (to) onMove(statue, to)
  }
  const press = (event: KeyboardEvent, statue: Statue) => {
    if (event.key === "Delete" || event.key === "Backspace") return onRemove(statue)
    const step = STEPS[event.key]
    const foot = step && footOf(statue)
    const to = foot && groundAt({ x: foot.x + step.x, y: foot.y + step.y })
    if (!to) return
    event.preventDefault()
    onMove(statue, to)
  }

  return statues.map((statue) => {
    const hero = heroes.get(statue.hero)
    const name = hero?.name ?? statue.hero
    const portrait = hero?.portrait ?? hero?.head
    return (
      <button
        key={`${statue.side}.${statue.hero}`}
        type="button"
        className="wiki-map-statue"
        data-statue={statue.side}
        data-holds=""
        aria-label={text(
          `${name}, ${SIDE_NAMES[statue.side][0]}. Kéo để chuyển chỗ`,
          `${name}, ${SIDE_NAMES[statue.side][1]}. Drag to move`,
        )}
        onPointerDown={(event) => lift(event, statue)}
        onPointerMove={(event) => carry(event, statue)}
        onPointerUp={(event) => drop(event, statue)}
        onPointerCancel={(event) => drop(event, statue)}
        onKeyDown={(event) => press(event, statue)}
        {...placed(statue)}
      >
        <i />
        <span>
          {portrait?.currentVersion?.url ? (
            <WikiImage
              src={portrait.currentVersion.url}
              focus={portrait.currentVersion.focalPoint}
              frameWidth={96}
              alt=""
              draggable={false}
            />
          ) : (
            name.charAt(0)
          )}
        </span>
      </button>
    )
  })
}
