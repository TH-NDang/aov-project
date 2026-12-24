import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from "react"
import type { ModeImage } from "../auto-chess-model"
import { MapGlyph, PatrolMark } from "@aov/ui/components/battle-map-glyph"
import {
  type Category,
  type MapArea,
  type MapContent,
  type MapLane,
  type MapObject,
  type MapPoint,
  type Marker,
  type PlacedCallout,
  type Standing,
} from "@aov/ui/lib/battle-map"
import type { SettledGround } from "@aov/ui/lib/map-grounds"
import type { LitWay, Role } from "@aov/ui/lib/map-roles"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { MapGround } from "./map-ground"
import type { ReliefRenderer } from "./relief/gl-kit"
import { loadRelief, type MapLook } from "./relief/load-relief"
import { isModelled } from "./relief/model/cast"
import { paintLight } from "./relief/relief-light"
import { planeTransform, project, viewWith, type Matrix, type ReliefView } from "./relief/relief-view"
import { useReliefCamera } from "./relief/use-relief-camera"
import type { March } from "./use-battle"
import { useBeam } from "./use-beam"
import { soldierAt, useMarch } from "./use-march"
import { useStanding } from "./use-standing"
import { useThinned } from "./use-thinned"
import { isNamedBy, PATROL_BOSS, RANDOM_BOSS } from "./map-layer-model"
import { calloutLabelId, groundLabelId, markerLabelId, placed, placeNames, raisedAt } from "./map-names"
import { MapRoles } from "./map-roles"
import "./map-board.css"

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

/** How far along the fan a marker sits when several share a place, 0 for one alone. */
const spreadOf = (marker: Marker) => marker.stack - (marker.stackSize - 1) / 2

const NONE: never[] = []
const CENTRE = { x: 50, y: 50 }

/** How high over the ground each kind's marker floats, in percent of the map, so what stands there stays in view. */
const PIN: Record<Category, number> = { STRUCTURE: 6.4, EPIC: 6.6, MONSTER: 3.6, MINION: 3, MECHANIC: 2.2 }

/** The side the flat ground is drawn at before it is laid down in the picture; large, so a closer look stays sharp. */
const PLANE = 1400

/** How long the view must rest before the names look for new places, in milliseconds. */
const REST = 140

export interface MapBoardHandle {
  /** Brings a place into the open part of the board, `at` across and down it. */
  show: (place: MapPoint, at: MapPoint, zoom: number) => void
  /** Moves the map aside until so many pixels are free to the right of a place. */
  makeRoom: (place: MapPoint, pixels: number) => void
  /** Whether a place lies in the part of the map on the board. */
  sees: (place: MapPoint) => boolean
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
  onSoldier,
  onGround,
  highlightArea = null,
  highlightLane = null,
  ways = NONE,
  route = null,
  faintRoute = false,
  roles = NONE,
  picked = 0,
  onRole,
  faintRoles = false,
  grounds = NONE,
  chosenGround = null,
  stretches = NONE,
  callouts = NONE,
  dimmed,
  glow = null,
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
  /** A press on a soldier, with where it stood. */
  onSoldier: (code: string, place: MapPoint) => void
  /** A press on the ground beside every place. */
  onGround: () => void
  highlightArea?: MapArea | null
  highlightLane?: MapLane | null
  /** The ways of the open role from its base. */
  ways?: readonly LitWay[]
  /** The way of a monster that walks the map. */
  route?: readonly MapPoint[] | null
  /** Draws that way quietly, for a monster that is not on it at the time shown. */
  faintRoute?: boolean
  /** The roles shown over the places they play. */
  roles?: readonly Role[]
  /** Which of its places the open role has taken. */
  picked?: number
  onRole?: (code: string, spot: number) => void
  /** Draws them faint while the board speaks of something else. */
  faintRoles?: boolean
  /** The lanes and areas drawn on the ground, each with its name. */
  grounds?: readonly SettledGround[]
  /** The area the reader has opened. */
  chosenGround?: SettledGround | null
  /** The stretches of the lanes on which soldiers can meet. */
  stretches?: readonly (readonly MapPoint[])[]
  /** The notes of a mark, those on a marker ringing it. */
  callouts?: PlacedCallout[]
  /** Markers drawn faint, such as those outside a chosen area. */
  dimmed?: ReadonlySet<string>
  /** What a list entry under the pointer names, every place of which is lit. */
  glow?: string | null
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
  const rest = useRef(0)
  const [drawn, setDrawn] = useState<MapLook | null>(null)
  const [turn, setTurn] = useState(0)

  const named = markers.filter((marker) => marker.object.category === "EPIC" && marker.stack === 0)

  // Over a picture of the ground stand only the figures that were added to it.
  const figures = drawn === "model" || (drawn === "photo" && !!content.relief?.figures?.some(({ assetId }) => assetId))
  const raise = ({ category }: MapObject, { x, y }: MapPoint) => ({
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
    for (const element of places.current) {
      const { x, y, h, head, monster, label } = element.dataset
      const spot = { x: Number(x), y: Number(y) }
      const body = monster ? renderer.current?.headAt(spot.x, spot.y) : Number(head ?? 0)
      const raised = { up: Number(h ?? 0), head: body || 0 }
      const top = raisedAt(last.current, spot, raised)
      const offset = label ? names.current.get(label) : undefined
      if (label) element.toggleAttribute("data-placed", !!offset)
      const across = top.x + (offset?.x ?? 0)
      const down = top.y + (offset?.y ?? 0)
      element.style.transform = `translate3d(${across.toFixed(1)}px, ${down.toFixed(1)}px, 0)`
      if (!raised.up && !raised.head) continue
      const foot = project(matrix, spot.x, spot.y).y * height
      element.style.setProperty("--stem", `${Math.max(0, foot - top.y).toFixed(1)}px`)
    }
    setTurn(Math.round(view.turn))
    window.clearTimeout(rest.current)
    rest.current = window.setTimeout(() => settle.current(), REST)
  }, [])
  const camera = useReliefCamera(stage, onFrame)
  const { redraw, fly } = camera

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
      const stood = roles.flatMap(({ spots }) => spots.map(({ place }) => place))
      const shown = { markers, dimmed, callouts, stretches, roles: stood, grounds: worn, raise, figures, bare, before }
      const next = placeNames(field, last.current, shown)
      const same =
        next.size === names.current.size &&
        [...next].every(([id, at]) => {
          const was = names.current.get(id)
          return was && Math.abs(was.x - at.x) < 0.5 && Math.abs(was.y - at.y) < 0.5
        })
      if (same) return
      names.current = next
      redraw()
    }
  })
  useLayoutEffect(() => {
    places.current = [...(stage.current?.querySelectorAll<HTMLElement>("[data-map-place]") ?? [])]
    redraw()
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
    picture.addEventListener("webglcontextlost", lost)
    void loadRelief(look, picture, code, content, leave.signal, redraw)
      .catch(() => null)
      .then((ready) => {
        if (leave.signal.aborted) return ready?.dispose()
        made = ready
        renderer.current = ready
        setDrawn(ready ? look : "flat")
        redraw()
      })
    return () => {
      leave.abort()
      picture.removeEventListener("webglcontextlost", lost)
      renderer.current = null
      setDrawn(null)
      made?.dispose()
    }
  }, [look, code, content, redraw])

  useStanding(stage, renderer, drawn, standings, redraw)
  useThinned(renderer, drawn, absent, ruins, redraw)
  const soldiers = useMarch(stage, renderer, drawn, march, redraw)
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
    const light = { grounds, chosen: chosenGround, role, stretches, route, faintRoute, callouts }
    renderer.current.light(paintLight(light, renderer.current.margin, colors))
    redraw()
  }, [drawn, grounds, chosenGround, stretches, highlightLane, route, faintRoute, callouts, redraw])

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
    sees: ({ x, y }) => {
      if (!last.current) return true
      const at = project(last.current.matrix, x, y)
      return Math.min(at.x, 1 - at.x, at.y, 1 - at.y) > 0.03
    },
    view: () => last.current?.view ?? null,
    back: (view) => fly(view),
  }))

  /** What a marker shows: its object in the form it has at the time shown, or null for one of several at random. */
  const faceOf = ({ object, forms = [object] }: Marker) => (forms.length === 1 ? forms[0]! : null)
  const titleOf = (marker: Marker) => faceOf(marker)?.name ?? text(...("patrol" in marker ? PATROL_BOSS : RANDOM_BOSS))
  const calledOut = new Set(callouts.map((callout) => callout.ref))
  const flat = look === "flat" || drawn === "flat"
  /** The soldier under the pointer: they are drawn with the ground and have no button of their own. */
  const under = ({ target, clientX, clientY }: MouseEvent<HTMLElement>) => {
    const field = stage.current
    if (!field || !last.current || !(target as Element).hasAttribute("data-map-ground")) return null
    const box = field.getBoundingClientRect()
    return soldierAt(soldiers.current, last.current, { x: clientX - box.left, y: clientY - box.top })
  }
  const above = () => fly((now) => ({ tilt: now.tilt > 80 ? 46 : 90 }))

  const board = (
    <div
      className="wiki-map-board"
      ref={stage}
      data-close={camera.close || undefined}
      data-ready={drawn || flat ? "" : undefined}
      data-figures={figures || undefined}
      onClick={(event) => {
        const soldier = under(event)
        if (soldier) onSoldier(soldier.code, { x: soldier.x, y: soldier.y })
        else if ((event.target as Element).hasAttribute("data-map-ground")) onGround()
      }}
      onPointerMove={(event) =>
        event.pointerType === "mouse" &&
        event.currentTarget.toggleAttribute("data-over", !event.buttons && !!under(event))
      }
    >
      {flat ? (
        <div className="wiki-map-plane" ref={plane} style={{ width: PLANE, height: PLANE }} data-map-ground="">
          <MapGround
            content={content}
            images={images}
            highlightArea={highlightArea}
            highlightLane={highlightLane}
            ways={ways}
            route={route}
            faintRoute={faintRoute}
            grounds={grounds}
            callouts={callouts}
          />
        </div>
      ) : (
        // A canvas keeps the kind of drawing it was first used for, so each look gets a new one.
        <canvas key={look} ref={canvas} className="wiki-map-relief" data-map-ground="" aria-hidden="true" />
      )}

      {markers.map((marker) => {
        const { object, spot } = marker
        const face = faceOf(marker)
        const title = titleOf(marker)
        const name = spot.label ? `${title}, ${spot.label}` : title
        return (
          // A big monster's name is already written beside it.
          <WikiTip key={marker.ref} title={title} line={spot.label} disabled={object.category === "EPIC"}>
            <button
              type="button"
              className="wiki-map-marker"
              data-category={object.category}
              data-side={spot.side ?? undefined}
              data-dim={dimmed?.has(marker.ref) || undefined}
              data-glow={isNamedBy(marker, glow) || undefined}
              data-bare={isBare(marker) || undefined}
              data-called={calledOut.has(marker.ref) || undefined}
              data-ref={marker.ref}
              data-fallen={(object.category === "STRUCTURE" && absent.has(marker.ref)) || undefined}
              aria-pressed={isNamedBy(marker, selected)}
              aria-label={name}
              style={{ "--spread": spreadOf(marker) } as CSSProperties}
              onClick={() => onPick(marker.ref)}
              {...placed(spot, PIN[object.category], object.category === "EPIC")}
            >
              <i className="wiki-map-marker-stem" />
              <span className="wiki-map-marker-face">
                {face ? (
                  <ObjectIcon object={face} images={images} size={16} />
                ) : "patrol" in marker ? (
                  <PatrolMark size={16} />
                ) : (
                  <MapGlyph glyph="BOSS" size={16} />
                )}
              </span>
            </button>
          </WikiTip>
        )
      })}

      <MapRoles roles={roles} open={highlightLane} picked={picked} glow={glow} dim={faintRoles} onPick={onRole} />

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
        const ringed = markers.find(({ ref }) => ref === callout.ref)
        return (
          <span
            key={index}
            className="wiki-map-callout"
            data-label={calloutLabelId(index)}
            {...placed(callout, ringed ? PIN[ringed.object.category] : 0, ringed?.object.category === "EPIC")}
          >
            {callout.label}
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
    </div>
  )
  return (
    <>
      {board}
      <div className="wiki-map-tools">
        {tools}
        <div className="wiki-map-controls" role="group" aria-label={text("Góc nhìn", "View")}>
          <WikiTip title={text("Phóng to", "Zoom in")}>
            <button
              type="button"
              data-zoom=""
              aria-label={text("Phóng to", "Zoom in")}
              onClick={() => fly((now) => ({ zoom: now.zoom * 1.5 }))}
            >
              <Mark d="M12 5v14M5 12h14" />
            </button>
          </WikiTip>
          <WikiTip title={text("Thu nhỏ", "Zoom out")}>
            <button
              type="button"
              data-zoom=""
              aria-label={text("Thu nhỏ", "Zoom out")}
              onClick={() => fly((now) => ({ zoom: now.zoom / 1.5 }))}
            >
              <Mark d="M5 12h14" />
            </button>
          </WikiTip>
          <WikiTip title={text("Nhìn từ trên", "From above")}>
            <button type="button" aria-label={text("Nhìn từ trên", "From above")} onClick={above}>
              <Mark d="M12 3 20 7.5v9L12 21l-8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9" />
            </button>
          </WikiTip>
          <WikiTip title={text("Về góc ban đầu", "Reset the view")}>
            <button
              type="button"
              aria-label={text("Về góc ban đầu", "Reset the view")}
              disabled={!camera.moved}
              onClick={camera.home}
            >
              <span className="wiki-map-compass" style={{ rotate: `${turn}deg` }}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path className="wiki-map-compass-near" d="M12 3.5 15.4 12H8.6Z" />
                  <path className="wiki-map-compass-far" d="M12 20.5 8.6 12h6.8Z" />
                </svg>
              </span>
            </button>
          </WikiTip>
        </div>
      </div>
    </>
  )
}

function Mark({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}
