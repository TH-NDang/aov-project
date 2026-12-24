import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react"
import type { ModeImage } from "../auto-chess-model"
import { LaneMark, MapGlyph } from "@aov/ui/components/battle-map-glyph"
import {
  centre,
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
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { MapGround } from "./map-ground"
import type { ReliefRenderer } from "./relief/gl-kit"
import { loadRelief, type MapLook } from "./relief/load-relief"
import { isModelled } from "./relief/model/cast"
import { paintLight } from "./relief/relief-light"
import { PLAN, planeTransform, project, viewWith, type Matrix, type ReliefView } from "./relief/relief-view"
import { useReliefCamera } from "./relief/use-relief-camera"
import type { March } from "./use-battle"
import { useMarch } from "./use-march"
import { useStanding } from "./use-standing"
import { useThinned } from "./use-thinned"
import { areaLabelId, calloutLabelId, markerLabelId, placeNames, raisedAt } from "./map-names"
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

/** No areas or lanes to keep names off. */
const NONE: never[] = []

/**
 * Areas whose names the board leaves out: the caves lie under Caesar and the Dragon and the jungles round the giants,
 * whose own names already say where they are. Only the bases and the river keep a name (owner, 29/11/2026).
 */
const UNNAMED_AREAS = new Set([
  "hang-caesar",
  "hang-rong",
  "rung-xanh-caesar",
  "rung-xanh-rong",
  "rung-do-caesar",
  "rung-do-rong",
])

/** How high over the ground each kind's marker floats, in percent of the map, so what stands there stays in view. */
const PIN: Record<Category, number> = { STRUCTURE: 6.4, EPIC: 6.6, MONSTER: 3.6, MINION: 3, MECHANIC: 2.2 }

/** The side the flat ground is drawn at before it is laid down in the picture; large, so a closer look stays sharp. */
const PLANE = 1400

/** The side of the picture for the small map, in pixels. */
const PLAN_SIDE = 560

/** How long the view must rest before the names look for new places, in milliseconds. */
const REST = 140

export interface MapBoardHandle {
  /** Brings a place into the open part of the board, `at` across and down it. */
  show: (place: MapPoint, at: MapPoint, zoom: number) => void
  view: () => ReliefView | null
  back: (view: ReliefView) => void
}

/**
 * The numbers an element over the ground is placed by. What belongs to a big monster is marked, since its icon floats
 * over its body where the look draws one.
 */
const placed = (point: MapPoint, height = 0, monster = false) => ({
  "data-map-place": "",
  "data-x": point.x,
  "data-y": point.y,
  "data-h": height || undefined,
  "data-monster": monster || undefined,
})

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
  march,
  selected,
  onPick,
  onGround,
  showAreas,
  highlightArea = null,
  highlightLane = null,
  route = null,
  faintRoute = false,
  laneMarks,
  callouts = NONE,
  dimmed,
  glow,
  quiet = false,
  anchor,
  onPlan,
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
  /** The towers that have fallen and the monsters that are still to come, by their places. */
  absent: ReadonlySet<string>
  march: March
  selected: string | null
  onPick: (ref: string) => void
  /** A press on the ground beside every place. */
  onGround: () => void
  /** Draws every area's outline and name, as buttons. */
  showAreas: boolean
  highlightArea?: MapArea | null
  highlightLane?: MapLane | null
  /** The way of a monster that walks the map. */
  route?: readonly MapPoint[] | null
  /** Draws that way quietly, for a monster that is not on it at the time shown. */
  faintRoute?: boolean
  /** The lanes tab marks each lane's role on the reader's side. */
  laneMarks?: boolean
  /** The notes of a mark, those on a marker ringing it. */
  callouts?: PlacedCallout[]
  /** Markers drawn faint, such as those outside a chosen area. */
  dimmed?: ReadonlySet<string>
  /** An object whose every place is lit, such as the one a list entry under the pointer names. */
  glow?: string | null
  /** Nothing is singled out, so a look with figures lets those speak and shows their icons only on pointing. */
  quiet?: boolean
  /** The place the reader's card points at, and what takes the element standing there. */
  anchor?: { point: MapPoint; height: number; ref: Ref<HTMLSpanElement> } | null
  /** Hears the ground from straight above as a picture, once this look is drawn. */
  onPlan?: (picture: string | null) => void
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
  const rest = useRef(0)
  const [drawn, setDrawn] = useState<MapLook | null>(null)
  const [turn, setTurn] = useState(0)

  const named = markers.filter((marker) => marker.object.category === "EPIC" && marker.stack === 0)
  const namedAreas = useMemo(
    () => (showAreas ? content.areas.filter((area) => !UNNAMED_AREAS.has(area.code)) : NONE),
    [showAreas, content.areas],
  )

  // Over a picture of the ground stand only the figures that were added to it.
  const figures = drawn === "model" || (drawn === "photo" && !!content.relief?.figures?.some(({ assetId }) => assetId))
  const raise = ({ category }: MapObject, { x, y }: MapPoint) => ({
    up: PIN[category],
    head: (category === "EPIC" && renderer.current?.headAt(x, y)) || 0,
  })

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
      const { x, y, h, monster, label } = element.dataset
      const spot = { x: Number(x), y: Number(y) }
      const raised = { up: Number(h ?? 0), head: (monster && renderer.current?.headAt(spot.x, spot.y)) || 0 }
      const top = raisedAt(last.current, spot, raised)
      const offset = label ? names.current.get(label) : undefined
      const across = top.x + (offset?.x ?? 0)
      const down = top.y + (offset?.y ?? 0)
      element.style.transform = `translate3d(${across.toFixed(1)}px, ${down.toFixed(1)}px, 0)`
      if (!raised.up) continue
      const foot = project(matrix, spot.x, spot.y).y * height
      element.style.setProperty("--stem", `${Math.max(0, foot - top.y).toFixed(1)}px`)
    }
    setTurn(Math.round(view.turn))
    window.clearTimeout(rest.current)
    rest.current = window.setTimeout(() => settle.current(), REST)
  }, [])
  const camera = useReliefCamera(stage, onFrame)
  const { redraw, fly } = camera
  const planned = useRef(onPlan)
  useEffect(() => {
    planned.current = onPlan
  })

  // The names look for places where they cover nothing once the view rests, and keep them while it moves.
  useEffect(() => {
    settle.current = () => {
      const field = stage.current
      if (!field || !last.current) return
      const next = placeNames(field, last.current, { markers, areas: namedAreas, callouts, raise, figures })
      const same =
        next.size === names.current.size &&
        [...next].every(([id, at]) => {
          const was = names.current.get(id)
          return was && Math.abs(was.x - at.x) < 0.5 && Math.abs(was.y - at.y) < 0.5
        })
      if (same) return
      names.current = next
      field.dataset.named = ""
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
        planned.current?.(ready?.plan(PLAN, PLAN_SIDE) ?? null)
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
  useThinned(renderer, drawn, absent, redraw)
  useMarch(stage, renderer, drawn, march, redraw)

  const lightAreas = showAreas ? content.areas : NONE
  useEffect(() => {
    if (!drawn || !renderer.current || !stage.current) return
    const gold = getComputedStyle(stage.current).getPropertyValue("--aov-accent").trim() || "#e8c977"
    const { margin } = renderer.current
    renderer.current.light(
      paintLight(
        { areas: lightAreas, area: highlightArea, lane: highlightLane, route, faintRoute, callouts },
        margin,
        gold,
      ),
    )
    redraw()
  }, [drawn, lightAreas, highlightArea, highlightLane, route, faintRoute, callouts, redraw])

  useImperativeHandle(ref, () => ({
    show: (place, at, zoom) =>
      fly((now) => {
        const { width = 1, height = 1 } = last.current ?? {}
        const closer = { ...now, zoom: Math.max(now.zoom, zoom) }
        return viewWith(closer, place, at, width / height)
      }),
    view: () => last.current?.view ?? null,
    back: (view) => fly(view),
  }))

  /** What a marker shows: its object in the form it has at the time shown, or null for one of several at random. */
  const faceOf = ({ object, forms = [object] }: Marker) => (forms.length === 1 ? forms[0]! : null)
  const titleOf = (marker: Marker) =>
    faceOf(marker)?.name ??
    ("patrol" in marker ? text("Boss đi tuần", "Boss on patrol") : text("Boss ngẫu nhiên", "Random boss"))
  const calledOut = new Set(callouts.map((callout) => callout.ref))
  const flat = look === "flat" || drawn === "flat"
  const above = () => fly((now) => ({ tilt: now.tilt > 80 ? 46 : 90 }))

  const board = (
    <div
      className="wiki-map-board"
      ref={stage}
      data-close={camera.close || undefined}
      data-ready={drawn || flat ? "" : undefined}
      data-figures={figures || undefined}
      onClick={(event) => (event.target as Element).hasAttribute("data-map-ground") && onGround()}
    >
      {flat ? (
        <div className="wiki-map-plane" ref={plane} style={{ width: PLANE, height: PLANE }} data-map-ground="">
          <MapGround
            content={content}
            images={images}
            showAreas={showAreas}
            highlightArea={highlightArea}
            highlightLane={highlightLane}
            route={route}
            faintRoute={faintRoute}
            laneMarks={laneMarks}
            callouts={callouts}
          />
        </div>
      ) : (
        // A canvas keeps the kind of drawing it was first used for, so each look gets a new one.
        <canvas key={look} ref={canvas} className="wiki-map-relief" data-map-ground="" aria-hidden="true" />
      )}

      {namedAreas.map((area) => (
        <button
          type="button"
          key={area.code}
          className="wiki-map-area-name"
          data-label={areaLabelId(area.code)}
          data-side={area.side ?? undefined}
          aria-pressed={selected === area.code}
          onClick={() => onPick(area.code)}
          {...placed(centre(area.outline))}
        >
          {area.name}
        </button>
      ))}

      {laneMarks &&
        content.lanes.flatMap((lane) =>
          lane.positions.map((point, index) => (
            <WikiTip key={`${lane.code}-${index}`} title={lane.name}>
              <button
                type="button"
                className="wiki-map-lane-mark"
                aria-pressed={selected === lane.code}
                aria-label={lane.name}
                onClick={() => onPick(lane.code)}
                {...placed(point, PIN.MONSTER)}
              >
                <LaneMark lane={lane} size={18} />
              </button>
            </WikiTip>
          )),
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
              data-glow={glow === object.code || undefined}
              data-bare={(figures && quiet && object.category !== "EPIC" && isModelled(object)) || undefined}
              data-called={calledOut.has(marker.ref) || undefined}
              data-ref={marker.ref}
              data-fallen={(object.category === "STRUCTURE" && absent.has(marker.ref)) || undefined}
              aria-pressed={selected === marker.ref || selected === object.code}
              aria-label={name}
              style={{ "--spread": spreadOf(marker) } as CSSProperties}
              onClick={() => onPick(marker.ref)}
              {...placed(spot, PIN[object.category], object.category === "EPIC")}
            >
              <i className="wiki-map-marker-stem" />
              <span className="wiki-map-marker-face">
                {face ? <ObjectIcon object={face} images={images} size={16} /> : <MapGlyph glyph="BOSS" size={16} />}
              </span>
            </button>
          </WikiTip>
        )
      })}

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
