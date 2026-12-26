import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from "react"
import type { ModeImage } from "../auto-chess-model"
import {
  type MapArea,
  type MapContent,
  type MapLane,
  type MapPoint,
  type Marker,
  type PlacedCallout,
  type Standing,
} from "@aov/ui/lib/battle-map"
import type { SettledGround } from "@aov/ui/lib/map-grounds"
import type { PatrolWay } from "@aov/ui/lib/map-patrol"
import type { LitWay, Role } from "@aov/ui/lib/map-roles"
import type { Soldier } from "@aov/ui/lib/map-march"
import type { Besieged } from "@aov/ui/lib/map-siege"
import { CELLS, PAST, type Viewer, type Watch } from "@aov/ui/lib/map-sight"
import type { LaneTower } from "@aov/ui/lib/map-waves"
import { useWikiText } from "../../../context/wiki-context"
import { MapGround } from "./map-ground"
import { arrowOf } from "./map-labels"
import { MapMarker, PIN } from "./map-marker"
import { MapWalker } from "./map-walker"
import type { ReliefRenderer } from "./relief/gl-kit"
import { loadRelief, type MapLook } from "./relief/load-relief"
import { isModelled } from "./relief/model/cast"
import { paintLight } from "./relief/relief-light"
import {
  cameraOf,
  groundAt,
  planeTransform,
  project,
  viewWith,
  type Matrix,
  type ReliefView,
} from "./relief/relief-view"
import { MapControls } from "./map-controls"
import { useReliefCamera } from "./relief/use-relief-camera"
import type { March } from "./use-battle"
import { useBeam } from "./use-beam"
import { bushAt, useBushes } from "./use-bushes"
import { soldierAt, useMarch } from "./use-march"
import { usePatrol, type PatrolTime } from "./use-patrol"
import { useSight } from "./use-sight"
import { useStanding } from "./use-standing"
import { useThinned } from "./use-thinned"
import { isNamedBy, PATROL_BOSS, PRESSES, RANDOM_BOSS } from "./map-layer-model"
import { asideOf, calloutLabelId, groundLabelId, markerLabelId, placed, placeNames, raisedAt } from "./map-names"
import { MapRoles } from "./map-roles"
import { MapOver } from "./map-over"
import { MapStatues, type HeroesByCode } from "./map-statues"
import { MapWait } from "./map-wait"
import { MapWord } from "./map-word"
import "./map-board.css"

const NONE: never[] = []
const CENTRE = { x: 50, y: 50 }

/** The side the flat ground is drawn at before it is laid down in the picture; large, so a closer look stays sharp. */
const PLANE = 1400

/** How close to the upper edge the signs of a walking monster come, in pixels: it starts in the far corner. */
const TOP = 40
/** The same for the plate of a role on a phone, whose board has its buttons along that edge, and how wide that is. */
const TOP_PHONE = 70
const PHONE = 600
/** How far under its place such a plate goes before it leaves the board with it. */
const SINK = 14

/** How long the view must rest before the names look for new places, in milliseconds. */
const REST = 140

/** How far from their marker its soldiers are looked for, in pixels. */
const AMONG = 90

/** Where the soldier or the bush stood whose kind is open, and which soldier it was. */
export interface Met {
  place: MapPoint
  soldier?: Pick<Soldier, "id" | "lane" | "side">
}
const metOf = ({ code, x, y, id, lane, side }: Soldier) => ({ code, place: { x, y }, soldier: { id, lane, side } })

export interface MapBoardHandle {
  /** Brings a place into the open part of the board, `at` across and down it. */
  show: (place: MapPoint, at: MapPoint, zoom: number) => void
  /** Moves the map aside until so many pixels are free to the right of a place. */
  makeRoom: (place: MapPoint, pixels: number) => void
  /** Shows the whole map clear above what covers so many pixels of the board's foot. */
  above: (pixels: number) => void
  /** Gives the board its foot again, and the closer look it had unless the reader has taken another since. */
  settle: (was: ReliefView) => void
  /** Shows the whole map, moved aside until a place stands clear of what covers the page as far as `left`. */
  whole: (place: MapPoint, left: number) => void
  /** Whether a place lies in the part of the map on the board. */
  sees: (place: MapPoint) => boolean
  /** How the reader looks at the map, or will once a flight has landed. */
  view: () => ReliefView | null
  back: (view: ReliefView) => void
}

/**
 * The battlefield as a relief the reader turns, tilts and comes closer to, with the blue base at the bottom left when
 * it opens. Over it stand a button for every place of every object shown, names and notes; they keep their size in
 * pixels at any distance, so they stay easy to press on a phone. Where the browser cannot draw the relief the flat
 * drawing lies on the same plane and moves the same way.
 */
export function MapBoard({
  ref,
  code,
  look,
  content,
  images,
  markers,
  standings = NONE,
  absent,
  ruins,
  march,
  selected,
  onPick,
  onThing,
  onSiege,
  onGround,
  onPlant,
  highlightArea = null,
  highlightLane = null,
  ways = NONE,
  route = null,
  faintRoute = false,
  patrolTime = null,
  roles = NONE,
  openRole = null,
  picked = 0,
  onRole,
  faintRoles = false,
  grounds = NONE,
  chosenGround = null,
  stretches = NONE,
  guns = NONE,
  opened = null,
  callouts = NONE,
  dimmed,
  glow = null,
  watch,
  fog,
  heroes,
  free,
  onStatue,
  onHero,
  anchor,
  tools,
  children,
}: {
  ref?: Ref<MapBoardHandle>
  code: string
  look: MapLook
  content: MapContent
  images: Record<string, ModeImage>
  markers: Marker[]
  /** The big monsters as they stand at the time shown, for the looks that can draw them. */
  standings?: readonly Standing[]
  /** The places whose figure is off the board: fallen, still to come or turned off by the reader. */
  absent: ReadonlySet<string>
  /** The fallen towers that leave a ruin. */
  ruins: ReadonlySet<string>
  march: March
  selected: string | null
  onPick: (ref: string) => void
  /** A press on a soldier or a bush, with where it stood and the lane a soldier walks. */
  onThing: (code: string, met: Met) => void
  /** Hears of the towers under attack with every picture of the soldiers. */
  onSiege: (besieged: readonly Besieged[]) => void
  /** A press on the ground beside every place. */
  onGround: () => void
  /** While the reader puts heroes on the map every press on it is a place for one, whatever stands there. */
  onPlant?: (place: MapPoint) => void
  highlightArea?: MapArea | null
  highlightLane?: MapLane | null
  /** The ways of the open role from its base. */
  ways?: readonly LitWay[]
  /** The way of a monster that walks the map. */
  route?: PatrolWay | null
  /** Draws that way quietly, for a monster that is not on it at the time shown. */
  faintRoute?: boolean
  /** When on its way that monster is seen. */
  patrolTime?: PatrolTime
  /** The roles shown over the places they play. */
  roles?: readonly Role[]
  openRole?: Role | null
  /** Which of its places the open role has taken. */
  picked?: number
  onRole?: (role: Role, spot: number) => void
  /** Draws them faint while the board speaks of something else. */
  faintRoles?: boolean
  /** The lanes and areas drawn on the ground, each with its name. */
  grounds?: readonly SettledGround[]
  /** The area the reader has opened. */
  chosenGround?: SettledGround | null
  /** The stretches of the lanes on which soldiers can meet. */
  stretches?: readonly (readonly MapPoint[])[]
  /** The towers and bases whose reach is drawn, and one the reader has opened, which then shows its own alone. */
  guns?: readonly LaneTower[]
  opened?: LaneTower | null
  /** The notes of a mark, those on a marker ringing it. */
  callouts?: PlacedCallout[]
  /** Markers drawn faint, such as those outside a chosen area. */
  dimmed?: ReadonlySet<string>
  /** What a list entry under the pointer names, every place of which is lit. */
  glow?: string | null
  /** What there is to see from, with the heroes the reader has put on the map, and whether the rest is dark. */
  watch: Watch
  fog: Viewer | null
  /** What takes one of those heroes that was moved, or taken off without a place, and who it is. */
  heroes: HeroesByCode
  free: (place: MapPoint) => MapPoint
  onStatue: (index: number, to: MapPoint | null) => void
  onHero: (index: number, hero: string) => void
  /** The place the reader's card points at, and what takes the element standing there. */
  anchor?: { point: MapPoint; height: number; ref: Ref<HTMLSpanElement> } | null
  /** Stands at the start of the row of view buttons, which phones have under the board. */
  tools?: ReactNode
  /** Overlays such as the timeline's reminder. */
  children?: ReactNode
}) {
  const text = useWikiText()
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const plane = useRef<HTMLDivElement>(null)
  const renderer = useRef<ReliefRenderer | null>(null)
  const places = useRef<HTMLElement[]>([])
  const names = useRef<ReadonlyMap<string, MapPoint>>(new Map())
  const last = useRef<{ matrix: Matrix; view: ReliefView; width: number; height: number } | null>(null)
  /** The view the names were last placed for. */
  const namedIn = useRef("")
  /** The view everything over the ground has its place in; empty once something but the view has changed. */
  const placedIn = useRef("")
  const rest = useRef(0)
  const [drawn, setDrawn] = useState<MapLook | null>(null)
  /** Whether the flat drawing lies there for a relief on its way, until that has faded in over it. */
  const [sketched, setSketched] = useState(true)
  const wait = useRef<HTMLParagraphElement>(null)
  const [turn, setTurn] = useState(0)
  /** How often the browser has given the drawing back after it took it away, as it does with a tab left behind. */
  const [regained, setRegained] = useState(0)

  const walker = markers.find((marker) => "patrol" in marker)
  const settled = useMemo(() => standings.filter(({ patrol }) => !patrol), [standings])

  // Over a picture of the ground stand only the figures that were added to it.
  const figures = drawn === "model" || (drawn === "photo" && !!content.relief?.figures?.some(({ assetId }) => assetId))
  const raise = ({ object: { category } }: Marker, { x, y }: MapPoint) => ({
    up: PIN[category],
    head: (category === "EPIC" && renderer.current?.headAt(x, y)) || 0,
  })

  /** Whether the figure says it all, so its icon waits for the pointer: always so where the look draws one. */
  const isBare = ({ object }: Marker) =>
    figures && object.category !== "EPIC" && (object.category === "MINION" || isModelled(object))
  /** The grounds that wear their name: a lane has its role's mark, and while one is open, its card has it. */
  const worn = highlightArea || highlightLane ? NONE : grounds.filter(({ spots }) => spots.length > 0)

  const settle = useRef(() => {})
  const onFrame = useCallback((matrix: Matrix, view: ReliefView, width: number, height: number) => {
    last.current = { matrix, view, width, height }
    const picture = canvas.current
    if (renderer.current && picture) {
      const dense = Math.min(window.devicePixelRatio || 1, 2)
      const across = Math.round(width * dense)
      const down = Math.round(height * dense)
      if (picture.width !== across || picture.height !== down) {
        picture.width = across
        picture.height = down
      }
      const away = Math.abs(view.turn)
      renderer.current.draw(matrix, Math.min(1, Math.max(0, (away - 60) / 60)))
    }
    if (plane.current) plane.current.style.transform = planeTransform(matrix, PLANE, width, height)
    // While only something on the map moves, all the rest keeps its place.
    const seen = [...matrix, width, height].join()
    const moved = seen !== placedIn.current
    placedIn.current = seen
    for (const element of places.current) {
      const { x, y, h, head, monster, label, walks, lift, kept } = element.dataset
      if (!moved && walks == null) continue
      const spot = { x: Number(x), y: Number(y) }
      const body = monster ? renderer.current?.headAt(spot.x, spot.y) : Number(head ?? 0)
      const raised = { up: Number(h ?? 0), head: body || 0 }
      const top = raisedAt(last.current, spot, raised)
      const offset = label ? names.current.get(label) : undefined
      if (label) element.toggleAttribute("data-placed", !!offset)
      if (offset && element.dataset.fight) {
        const { from, long, turn } = arrowOf(offset, { width: element.offsetWidth, height: element.offsetHeight })
        const arrow = { x: `${from.x}px`, y: `${from.y}px`, long: `${long}px`, turn: `${turn}deg` }
        for (const [name, value] of Object.entries(arrow)) element.style.setProperty(`--arrow-${name}`, value)
      }
      const across = top.x + (offset?.x ?? 0)
      const foot = project(matrix, spot.x, spot.y).y * height
      const under = kept == null ? -Infinity : Math.min(width < PHONE ? TOP_PHONE : TOP, foot + SINK)
      const down = lift ? Math.max(TOP, top.y - Number(lift)) : Math.max(under, top.y + (offset?.y ?? 0))
      element.style.transform = `translate3d(${across.toFixed(1)}px, ${down.toFixed(1)}px, 0)`
      if (!raised.up && !raised.head) continue
      element.style.setProperty("--stem", `${Math.max(0, foot - Math.max(under, top.y)).toFixed(1)}px`)
    }
    if (!moved) return
    setTurn(Math.round(view.turn))
    window.clearTimeout(rest.current)
    rest.current = window.setTimeout(() => settle.current(), REST)
  }, [])
  const camera = useReliefCamera(stage, onFrame)
  const { redraw, fly } = camera
  /** The same once something but the view has changed, so all of it is placed anew. */
  const replace = useCallback(() => {
    placedIn.current = ""
    redraw()
  }, [redraw])

  // The names look for places where they cover nothing once the view rests, and keep them while it moves.
  useEffect(() => {
    settle.current = () => {
      const field = stage.current
      if (!field || !last.current) return
      const bare = new Set(markers.filter(isBare).map(({ ref }) => ref))
      const { matrix, width, height } = last.current
      const seen = [...matrix, width, height].join()
      const before = seen === namedIn.current ? names.current : undefined
      namedIn.current = seen
      const stood = roles.flatMap((role) =>
        role.spots.map((spot) => ({
          ...spot.place,
          choice: role.spots.length > 1,
          aside: asideOf(content, role, spot, roles),
        })),
      )
      const resting = markers.filter((marker) => marker !== walker)
      const shown = {
        markers: resting,
        dimmed,
        callouts,
        stretches,
        roles: stood,
        grounds: worn,
        raise,
        figures,
        bare,
        before,
      }
      const next = placeNames(field, last.current, shown)
      const same =
        next.size === names.current.size &&
        [...next].every(([id, at]) => {
          const was = names.current.get(id)
          return was && Math.abs(was.x - at.x) < 0.5 && Math.abs(was.y - at.y) < 0.5
        })
      if (same) return
      names.current = next
      replace()
    }
  })
  useLayoutEffect(() => {
    places.current = [...(stage.current?.querySelectorAll<HTMLElement>("[data-map-place]") ?? [])]
    replace()
  })
  useEffect(() => () => window.clearTimeout(rest.current), [])

  useEffect(() => {
    const picture = canvas.current
    if (look === "flat" || !picture) return
    const leave = new AbortController()
    let made: ReliefRenderer | null = null
    const lost = (event: Event) => {
      event.preventDefault()
      if (!leave.signal.aborted) setDrawn("flat")
    }
    const back = () => {
      if (leave.signal.aborted) return
      setDrawn(null)
      setSketched(true)
      setRegained((times) => times + 1)
    }
    picture.addEventListener("webglcontextlost", lost)
    picture.addEventListener("webglcontextrestored", back)
    const tell = (share: number) => wait.current?.style.setProperty("--come", `${share}`)
    void loadRelief(look, picture, code, content, leave.signal, replace, tell)
      .catch(() => null)
      .then((ready) => {
        if (leave.signal.aborted) return ready?.dispose()
        made = ready
        renderer.current = ready
        setDrawn(ready ? look : "flat")
        replace()
      })
    return () => {
      leave.abort()
      picture.removeEventListener("webglcontextlost", lost)
      picture.removeEventListener("webglcontextrestored", back)
      renderer.current = null
      setDrawn(null)
      setSketched(true)
      made?.dispose()
    }
  }, [look, code, content, replace, regained])

  useStanding(stage, renderer, drawn, settled, replace)
  usePatrol(stage, renderer, drawn, standings, patrolTime, redraw)
  useThinned(renderer, drawn, absent, ruins, replace)
  const bushes = useBushes(content, absent)
  const isBush = ({ object }: Marker) => object.glyph === "BUSH"
  const areLit = markers.some((marker) => isBush(marker) && (isNamedBy(marker, glow) || isNamedBy(marker, selected)))
  const litBushes = areLit ? bushes : NONE
  const sight = useSight(stage, renderer, drawn ?? look === "flat", watch, fog, redraw)
  const { put, inSight } = sight
  const step = useCallback(
    (soldiers: readonly Soldier[], seconds: number, besieged: readonly Besieged[]) => {
      put(soldiers, seconds, besieged)
      onSiege(besieged)
    },
    [put, onSiege],
  )
  useMarch(stage, renderer, drawn, march, step, redraw)
  useBeam(stage, renderer, drawn, ways, redraw)

  useEffect(() => {
    if (!drawn || !renderer.current || !stage.current) return
    const style = getComputedStyle(stage.current)
    const color = (token: string, or: string) => style.getPropertyValue(token).trim() || or
    const colors = {
      gold: color("--aov-accent", "#e8c977"),
      blue: color("--aov-wiki-info", "#6fb1ff"),
      red: color("--aov-wiki-danger", "#ff7a6b"),
    }
    const role = highlightLane?.code ?? null
    const ground = { grounds, chosen: chosenGround, role, bushes: litBushes, stretches, guns, opened }
    renderer.current.light(paintLight({ ...ground, route, faintRoute, callouts }, renderer.current.margin, colors))
    redraw()
  }, [
    drawn,
    grounds,
    chosenGround,
    litBushes,
    stretches,
    guns,
    opened,
    highlightLane,
    route,
    faintRoute,
    callouts,
    redraw,
  ])

  useImperativeHandle(ref, () => ({
    show: (place, at, zoom) =>
      fly((now) => {
        const { width = 1, height = 1 } = last.current ?? {}
        const closer = { ...now, zoom: Math.max(now.zoom, zoom) }
        return viewWith(closer, place, at, width / height)
      }),
    makeRoom: ({ x, y }, pixels) => {
      if (!last.current) return
      const over = project(last.current.matrix, x, y).x + pixels / last.current.width - 1
      if (over > 0) fly((now) => ({ aside: now.aside - over }))
    },
    above: (pixels) => {
      const below = pixels / (stage.current?.clientHeight || Infinity)
      fly((now) => ({ ...now, zoom: 1, x: 50, y: 50, aside: 0, below }))
    },
    settle: ({ zoom, x, y, aside }) =>
      fly((now) => ({ ...(now.zoom === 1 ? { ...now, zoom, x, y, aside } : now), below: 0 })),
    whole: ({ x, y }, left) =>
      fly((now) => {
        const { width = 1, height = 1 } = last.current ?? {}
        const all = { ...now, zoom: 1, x: 50, y: 50, aside: 0 }
        const free = (left - (stage.current?.getBoundingClientRect().left ?? 0)) / width
        return { ...all, aside: Math.max(0, free - project(cameraOf(all, width / height), x, y).x) }
      }),
    sees: ({ x, y }) => {
      if (!last.current) return true
      const at = project(last.current.matrix, x, y)
      return Math.min(at.x, 1 - at.x, at.y, 1 - at.y) > 0.03
    },
    view: camera.looks,
    back: (view) => fly(view),
  }))

  /** What a marker shows: its object in the form it has at the time shown, or null for one of several at random. */
  const faceOf = ({ object, forms = [object] }: Marker) => (forms.length === 1 ? forms[0]! : null)
  const titleOf = (marker: Marker) => faceOf(marker)?.name ?? text(...("patrol" in marker ? PATROL_BOSS : RANDOM_BOSS))
  const pressOf = ({ object, ref }: Marker) => {
    if (object.category === "MINION") return text(...PRESSES.soldier)
    return object.glyph === "TOWER" ? text(...(absent.has(ref) ? PRESSES.ruin : PRESSES.tower)) : null
  }
  /** The big monsters whose name is written beside them, but not next to a note that says it. */
  const named = markers.filter(
    (marker) =>
      marker.object.category === "EPIC" &&
      marker.stack === 0 &&
      marker !== walker &&
      marker.later == null &&
      !callouts.some(({ ref, label }) => ref === marker.ref && label.includes(titleOf(marker))),
  )
  const calledOut = new Set(callouts.flatMap(({ ref, plain }) => (plain ? [] : ref)))
  const flat = look === "flat" || drawn === "flat"
  /** The place of the map under a point of the board, in pixels. */
  const placeAt = ({ x, y }: MapPoint) => {
    if (!last.current) return null
    const { matrix, width, height } = last.current
    return groundAt(matrix, { x: x / width, y: y / height })
  }
  const plantAt = ({ target, detail, clientX, clientY }: MouseEvent<HTMLElement>) => {
    const box = stage.current?.getBoundingClientRect()
    // The second press of a double click means the hero of the first.
    if (!box || detail > 1 || !(target as Element).hasAttribute("data-map-ground")) return
    const place = placeAt({ x: clientX - box.left, y: clientY - box.top })
    if (place && Math.min(place.x, place.y, 100 - place.x, 100 - place.y) >= 0) onPlant?.(place)
  }
  /** The soldier a press at a point of the board means; while heroes are placed a press means them. */
  const soldierUnder = (at: MapPoint) =>
    (last.current && !onPlant && soldierAt(inSight.current, last.current, at)) || null
  /** The soldier or bush under the pointer: they are drawn with the ground and have no button of their own. */
  const under = ({ target, clientX, clientY }: MouseEvent<HTMLElement>) => {
    const field = stage.current
    if (!field || !last.current || onPlant || !(target as Element).hasAttribute("data-map-ground")) return null
    const box = field.getBoundingClientRect()
    const at = { x: clientX - box.left, y: clientY - box.top }
    const soldier = soldierUnder(at)
    if (soldier) return metOf(soldier)
    const bush = markers.find(isBush)
    const place = bush && bushAt(bushes, last.current, at)
    return place ? { code: bush.object.code, place } : null
  }
  /** The marker of the soldiers stands among them, so a press on it means the one it is nearest to. */
  const pick = (marker: Marker, { currentTarget, detail, clientX, clientY }: MouseEvent<HTMLElement>) => {
    const box = stage.current?.getBoundingClientRect()
    if (marker.object.category !== "MINION" || !box || !last.current) return onPick(marker.ref)
    const mark = currentTarget.getBoundingClientRect()
    // A key presses it without a pointer.
    const at = detail ? { x: clientX, y: clientY } : { x: mark.x + mark.width / 2, y: mark.bottom }
    const soldier = soldierAt(inSight.current, last.current, { x: at.x - box.left, y: at.y - box.top }, AMONG)
    if (soldier) onThing(soldier.code, metOf(soldier))
    else onPick(marker.ref)
  }

  const board = (
    <div
      className="wiki-map-board"
      ref={stage}
      data-close={camera.close || undefined}
      data-drag={camera.drag}
      data-ready={drawn || flat ? "" : undefined}
      data-arriving={(sketched && !flat) || undefined}
      data-figures={figures || undefined}
      data-planting={onPlant ? "" : undefined}
      onClick={(event) => {
        if (onPlant) {
          // So a double click does not bring the map closer.
          event.preventDefault()
          return plantAt(event)
        }
        const thing = under(event)
        if (thing) {
          // So the camera does not take it for half of a double click (camera-gestures.ts).
          event.preventDefault()
          onThing(thing.code, thing)
        } else if ((event.target as Element).hasAttribute("data-map-ground")) onGround()
      }}
      onPointerMove={(event) =>
        event.pointerType === "mouse" &&
        event.currentTarget.toggleAttribute("data-over", !event.buttons && !!under(event))
      }
    >
      {(flat || sketched) && (
        <div
          className="wiki-map-plane"
          ref={plane}
          style={{ width: PLANE, height: PLANE }}
          data-map-ground=""
          data-sketch={!flat || undefined}
          onTransitionEnd={({ target, currentTarget }) => target === currentTarget && drawn && setSketched(false)}
        >
          {flat ? (
            <MapGround
              content={content}
              images={images}
              highlightArea={highlightArea}
              highlightLane={highlightLane}
              ways={ways}
              route={route}
              faintRoute={faintRoute}
              bushes={bushes}
              litBushes={litBushes}
              grounds={grounds}
              guns={opened ? [opened] : guns}
              callouts={callouts}
            />
          ) : (
            <MapGround content={content} images={images} bushes={bushes} />
          )}
          {flat && fog && (
            <canvas className="wiki-map-dark" width={CELLS} height={CELLS} style={{ inset: `-${PAST}%` }} />
          )}
        </div>
      )}
      {!flat && (
        // A canvas keeps the drawing it was first used for, so each look and each start after a loss gets a new one.
        <canvas
          key={`${look}-${regained}`}
          ref={canvas}
          className="wiki-map-relief"
          data-map-ground=""
          aria-hidden="true"
        />
      )}
      {!flat && !drawn && <MapWait ref={wait} />}

      {markers.map((marker) => (
        <MapMarker
          key={marker.ref}
          marker={marker}
          face={faceOf(marker)}
          title={titleOf(marker)}
          hint={pressOf(marker)}
          images={images}
          dim={dimmed?.has(marker.ref)}
          lit={isNamedBy(marker, glow)}
          // What a note speaks of wears its icon, so the note has something to stand beside.
          bare={isBare(marker) && !calledOut.has(marker.ref)}
          called={calledOut.has(marker.ref)}
          fallen={marker.object.category === "STRUCTURE" && absent.has(marker.ref)}
          chosen={isNamedBy(marker, selected)}
          onPick={(event) => pick(marker, event)}
        />
      ))}
      {walker && (
        <MapWalker
          marker={walker}
          name={titleOf(walker)}
          note={callouts.find(({ ref }) => ref === walker.ref)?.label}
          dim={dimmed?.has(walker.ref)}
        />
      )}

      <MapRoles
        content={content}
        roles={roles}
        open={openRole}
        picked={picked}
        glow={glow}
        dim={faintRoles}
        onPick={onRole}
      />

      <MapStatues
        statues={watch.statues}
        heroes={heroes}
        footOf={({ x, y }) => {
          if (!last.current) return null
          const { matrix, width, height } = last.current
          const at = project(matrix, x, y)
          return { x: at.x * width, y: at.y * height }
        }}
        groundAt={placeAt}
        free={free}
        onCarry={(carried) => {
          sight.carry(carried)
          replace()
        }}
        onMove={onStatue}
        onHero={onHero}
      />

      {worn.map(({ ref, name, kind, side, spots }) => (
        <button
          key={ref}
          type="button"
          className="wiki-map-ground-name"
          data-label={groundLabelId(ref)}
          data-kind={kind}
          data-side={side ?? undefined}
          onClick={() => onPick(ref)}
          {...placed(spots[0] ?? CENTRE)}
        >
          {name}
        </button>
      ))}

      {named.map((marker) => (
        <span
          key={marker.ref}
          className="wiki-map-marker-name"
          data-label={markerLabelId(marker.ref)}
          data-dim={dimmed?.has(marker.ref) || undefined}
          aria-hidden="true"
          {...placed(marker.spot, PIN.EPIC, true)}
        >
          {titleOf(marker)}
        </span>
      ))}

      {callouts.map((callout, index) => {
        if (!callout.label || (callout.ref && callout.ref === walker?.ref)) return null
        const ringed = markers.find(({ ref }) => ref === callout.ref)
        return (
          <span
            key={index}
            className="wiki-map-callout"
            data-other={callout.other || undefined}
            data-fight={callout.fight || undefined}
            data-label={calloutLabelId(index)}
            {...placed(callout, ringed ? PIN[ringed.object.category] : 0, ringed?.object.category === "EPIC")}
          >
            {callout.label}
            {callout.fight && <i />}
          </span>
        )
      })}

      {anchor && (
        <span
          className="wiki-map-anchor"
          ref={anchor.ref}
          aria-hidden="true"
          {...placed(anchor.point, anchor.height)}
        />
      )}

      {children}
      <MapOver
        stage={stage}
        shown={last}
        content={content}
        guns={opened ? [opened] : guns}
        bushes={bushes}
        grounds={grounds}
        heroes={heroes}
        statues={watch.statues}
        seenFrom={sight.seenBy}
        soldierAt={soldierUnder}
      />
      <MapWord word={camera.word} />
    </div>
  )
  return (
    <>
      {board}
      <MapControls camera={camera} turn={turn}>
        {tools}
      </MapControls>
    </>
  )
}
