import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react"
import { SIDE_NAMES, type MapPoint, type Side } from "@aov/ui/lib/battle-map"
import type { Statue } from "@aov/ui/lib/map-sight"
import { HeroQuickSwitch } from "../../../components/hero-quick-switch"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiText } from "../../../context/wiki-context"
import type { HeroListItem } from "../../../lib/hero-api"
import { placed } from "./map-names"
import "./map-statues.css"

/** The heroes by their codes, for the names and pictures of the eyes. */
export type HeroesByCode = ReadonlyMap<string, HeroListItem>

/** How far a key moves a pin, in pixels of the board. */
const STEP = 10
const STEPS: Partial<Record<string, MapPoint>> = {
  ArrowLeft: { x: -STEP, y: 0 },
  ArrowRight: { x: STEP, y: 0 },
  ArrowUp: { x: 0, y: -STEP },
  ArrowDown: { x: 0, y: STEP },
}
/** How far a press may slip before it is a drag, in pixels. */
const SLIP = 4

export function EyeIcon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

/** Who watches from an eye: the face of its hero, else the eye itself. */
export function StatueFace({ statue, heroes, width }: { statue: Statue; heroes: HeroesByCode; width: number }) {
  if (!statue.hero) return <EyeIcon size={Math.round(width * 0.7)} />
  const hero = heroes.get(statue.hero)
  const face = (hero?.head ?? hero?.portrait)?.currentVersion
  if (!face?.url) return (hero?.name ?? statue.hero).charAt(0)
  return <WikiImage src={face.url} focus={face.focalPoint} frameWidth={width} alt="" draggable={false} />
}

/** What an eye is called: its hero, else its number in the team. */
export function useStatueName(statues: readonly Statue[], heroes: HeroesByCode) {
  const text = useWikiText()
  const nth = (statue: Statue) => statues.filter(({ side }) => side === statue.side).indexOf(statue) + 1
  const colour = (side: Side): readonly [string, string] => [SIDE_NAMES[side][0].toLowerCase(), SIDE_NAMES[side][1]]
  return (statue: Statue) => {
    if (statue.hero) return heroes.get(statue.hero)?.name ?? statue.hero
    const [vi, en] = colour(statue.side)
    return text(`Mắt ${vi} ${nth(statue)}`, `${en} eye ${nth(statue)}`)
  }
}

/**
 * The eyes the reader has planted, each a pin in the colour of its side whose point stands on the ground. A press opens
 * the heroes to give it one. It is dragged to another place, beside the wall when that lies in one, or moved with the
 * arrow keys; while it is carried only the board hears of it.
 */
export function MapStatues({
  statues,
  heroes,
  footOf,
  groundAt,
  free,
  onCarry,
  onMove,
  onHero,
}: {
  statues: readonly Statue[]
  heroes: HeroesByCode
  /** Where a place of the map shows, in pixels of the board, and the place that shows there. */
  footOf: (place: MapPoint) => MapPoint | null
  groundAt: (at: MapPoint) => MapPoint | null
  /** The nearest place somebody can stand at. */
  free: (place: MapPoint) => MapPoint
  /** All of them with the one that is carried where it is by now. */
  onCarry: (statues: readonly Statue[]) => void
  /** Moves the eye at an index of the list, or takes it off without a place. */
  onMove: (index: number, to: MapPoint | null) => void
  onHero: (index: number, hero: string) => void
}) {
  const text = useWikiText()
  const nameOf = useStatueName(statues, heroes)
  const carried = useRef<{ from: MapPoint; foot: MapPoint; to: MapPoint | null } | null>(null)
  // The click the browser sends after a drag opens nothing.
  const slipped = useRef(false)

  const lift = (event: PointerEvent<HTMLElement>, statue: Statue) => {
    slipped.current = false
    const foot = footOf(statue)
    if (event.button || !foot) return
    event.currentTarget.setPointerCapture(event.pointerId)
    carried.current = { from: { x: event.clientX, y: event.clientY }, foot, to: null }
  }
  const carry = (event: PointerEvent<HTMLElement>, statue: Statue) => {
    const way = carried.current
    if (!way) return
    const [dx, dy] = [event.clientX - way.from.x, event.clientY - way.from.y]
    if (!slipped.current && Math.hypot(dx, dy) < SLIP) return
    slipped.current = true
    event.currentTarget.dataset.carried = ""
    const ground = groundAt({ x: way.foot.x + dx, y: way.foot.y + dy })
    if (!ground) return
    way.to = free({ x: Math.max(0, Math.min(100, ground.x)), y: Math.max(0, Math.min(100, ground.y)) })
    event.currentTarget.dataset.x = String(way.to.x)
    event.currentTarget.dataset.y = String(way.to.y)
    onCarry(statues.map((one) => (one === statue ? { ...one, ...way.to } : one)))
  }
  const drop = (event: PointerEvent<HTMLElement>, index: number) => {
    delete event.currentTarget.dataset.carried
    const to = carried.current?.to
    carried.current = null
    if (to) onMove(index, to)
  }
  const click = (event: MouseEvent) => {
    if (slipped.current) event.preventDefault()
    slipped.current = false
  }
  const press = (event: KeyboardEvent, statue: Statue, index: number) => {
    if (event.key === "Delete" || event.key === "Backspace") return onMove(index, null)
    const step = STEPS[event.key]
    const foot = step && footOf(statue)
    const to = foot && groundAt({ x: foot.x + step.x, y: foot.y + step.y })
    if (!to) return
    event.preventDefault()
    onMove(index, to)
  }

  return statues.map((statue, index) => {
    const name = nameOf(statue)
    return (
      <HeroQuickSwitch
        key={index}
        label={text("Gán tướng", "Assign a hero")}
        currentHeroId={statue.hero ? heroes.get(statue.hero)?.id : undefined}
        onHero={(hero) => onHero(index, hero)}
        trigger={
          <button
            type="button"
            className="wiki-map-statue"
            data-statue={statue.side}
            data-holds=""
            aria-label={text(`${name}. Bấm để gán tướng, kéo để đổi chỗ`, `${name}. Press for a hero, drag to move`)}
            onPointerDown={(event) => lift(event, statue)}
            onPointerMove={(event) => carry(event, statue)}
            onPointerUp={(event) => drop(event, index)}
            onPointerCancel={(event) => drop(event, index)}
            onClick={click}
            onKeyDown={(event) => press(event, statue, index)}
            {...placed(statue)}
          >
            <i />
            <span>
              <StatueFace statue={statue} heroes={heroes} width={24} />
            </span>
          </button>
        }
      />
    )
  })
}
