import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react"
import { useStreamLocale } from "../../../../components/stream-locale"
import { useStreamTheme } from "../../../../components/stream-theme"
import { competitionRegionName } from "../../../../lib/competition-filters"
import { placeWords } from "../../../../lib/place-words"
import { shortCompetitionName } from "../../../../lib/season-name"
import { boundsOf } from "../model/land-grid.ts"
import { landShape, placesOf, teamAt, territoryBounds, type LandPlan } from "../model/land-plan.ts"
import { ARCHIPELAGOS, mapPoint } from "../model/lands.ts"
import { LAND_CODES, type LandCode } from "../model/team-influence.ts"
import type { Bounds, Insets } from "../model/map-camera.ts"
import { LAND_WORDS, NEIGHBOUR_WORDS, SEA_WORDS } from "../model/map-words.ts"
import { logoArt, type LogoArt } from "./logo-art.ts"
import { MapHand } from "./map-hand.ts"
import { COLOURS, paintMap, type MapColours, type MapScene, type MapWord } from "./map-painter.ts"
import { useMapLands } from "./use-map-lands.ts"
import "./team-map.css"

/** What the page asks of the map from outside it. */
export type TeamMapHandle = {
  showLand: (code: LandCode | null) => void
  showTeam: (teamId: string) => void
  zoom: (factor: number) => void
}

const around = (all: readonly Bounds[]): Bounds => ({
  left: Math.min(...all.map(({ left }) => left)),
  top: Math.min(...all.map(({ top }) => top)),
  right: Math.max(...all.map(({ right }) => right)),
  bottom: Math.max(...all.map(({ bottom }) => bottom)),
})
/** Vietnam is shown with its archipelagos. */
const ISLANDS = boundsOf(ARCHIPELAGOS.flatMap(({ islands }) => islands))
/** On a screen taller than it is wide, the far east of Indonesia would make every country small. */
const EAST_ON_PHONES = mapPoint(125.5, 0)[0]

/** The part of the map a country takes, or all of the divided ones, with a little sea around. */
function boundsFor(code: LandCode | null, upright: boolean): Bounds {
  const lands = (code ? [code] : LAND_CODES).map((one) => landShape(one).bounds)
  const whole = around(code === "VN" ? [...lands, ISLANDS] : lands)
  const { left, top, bottom } = whole
  const right = !code && upright ? EAST_ON_PHONES : whole.right
  const rim = Math.max(right - left, bottom - top) * 0.05
  return { left: left - rim, top: top - rim, right: right + rim, bottom: bottom + rim }
}

/** Reads the colours of the map's sheet; the element's own colour stands in for each, so the browser resolves them. */
function readColours(probe: HTMLElement): MapColours {
  const colours = COLOURS.map((name) => {
    probe.style.color = `var(--tm-${name})`
    return [name, getComputedStyle(probe).color]
  })
  probe.style.color = ""
  return Object.fromEntries(colours) as MapColours
}

export function TeamMap({
  plans,
  chosen = null,
  onChoose,
  land,
  insets,
  handle,
  still = false,
}: {
  plans: ReadonlyMap<LandCode, LandPlan>
  chosen?: string | null
  onChoose?: (teamId: string | null) => void
  /** The country the map opens on, null for all of them; undefined until it is known. */
  land: LandCode | null | undefined
  insets: Insets
  handle?: Ref<TeamMapHandle>
  /** A picture of the map, which no hand moves. */
  still?: boolean
}) {
  const { text, languageTag, eventName } = useStreamLocale()
  const { theme } = useStreamTheme()
  const canvas = useRef<HTMLCanvasElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const hand = useRef<MapHand | null>(null)
  const scene = useRef<MapScene | null>(null)
  const arts = useRef(new Map<string, LogoArt>())
  const [pointed, setPointed] = useState<string | null>(null)
  const redraw = useCallback(() => hand.current?.redraw(), [])
  const lands = useMapLands(plans, redraw)

  const words = useMemo((): MapWord[] => {
    const names = new Intl.DisplayNames([languageTag], { type: "region", style: "short" })
    return [
      ...SEA_WORDS.map(({ name, at: [x, y] }) => ({
        text: text(name[0], name[1]),
        x,
        y,
        kind: "sea" as const,
        side: "middle" as const,
      })),
      ...NEIGHBOUR_WORDS.map(([code, [x, y]]) => ({
        text: names.of(code) ?? code,
        x,
        y,
        kind: "around" as const,
        side: "middle" as const,
      })),
      ...LAND_CODES.map((code) => {
        const { at, side } = LAND_WORDS[code]
        const name = competitionRegionName(code, languageTag).toLocaleUpperCase(languageTag)
        return { text: name, x: at[0], y: at[1], kind: "land" as const, side, land: code }
      }),
    ]
  }, [languageTag, text])
  const [colours, setColours] = useState<{ of: string; read: MapColours; font: string } | null>(null)
  useLayoutEffect(() => {
    const element = canvas.current!
    setColours({ of: theme, read: readColours(element), font: getComputedStyle(element).fontFamily })
  }, [theme])

  useLayoutEffect(() => {
    if (!colours) return
    scene.current = {
      lands: new Map(),
      arts: arts.current,
      theme,
      colours: colours.read,
      font: colours.font,
      words,
      archipelagos: ARCHIPELAGOS.map(({ name }) => text(name[0], name[1])),
      chosen,
      pointed,
      free: text("Đất trống", "Unclaimed"),
      featWords: ({ place, view }) => ({
        place: placeWords(place, text),
        event: eventName(shortCompetitionName(view)),
      }),
    }
    redraw()
  }, [chosen, colours, eventName, pointed, redraw, text, theme, words])

  // The marks of the teams on the map, each drawn as soon as it is there.
  useEffect(() => {
    let left = false
    for (const { teams } of plans.values())
      for (const team of teams) {
        if (arts.current.has(team.id)) continue
        void logoArt(team).then((art) => {
          arts.current.set(team.id, art)
          if (!left) redraw()
        })
      }
    return () => {
      left = true
    }
  }, [plans, redraw])

  // The country the map opened on, at once; later changes of it are flights the page asks for.
  const opened = useRef<LandCode | null | undefined>(undefined)
  const latest = useRef({ plans, onChoose, insets })
  useLayoutEffect(() => {
    latest.current = { plans, onChoose, insets }
  })
  useEffect(() => {
    const own = new MapHand(canvas.current!, {
      draw: (camera, view, sharp) => {
        const context = canvas.current?.getContext("2d", { alpha: false })
        if (context && scene.current) paintMap(context, { ...scene.current, lands: lands.current }, camera, view, sharp)
      },
      onTap: (x, y, reach) => latest.current.onChoose?.(teamAt(latest.current.plans, x, y, reach)),
      onPoint: (place) => {
        setPointed(place && teamAt(latest.current.plans, place.x, place.y))
        if (place && tip.current) tip.current.style.translate = `${place.viewX}px ${place.viewY}px`
      },
    })
    hand.current = own
    own.insets = latest.current.insets
    if (opened.current !== undefined) own.show(boundsFor(opened.current, own.upright()), false)
    return own.attach(still)
  }, [lands, still])
  useEffect(() => {
    if (opened.current !== undefined || land === undefined || !hand.current) return
    opened.current = land
    hand.current.show(boundsFor(land, hand.current.upright()), false)
  }, [land])
  const flyTo = useCallback((teamId: string) => {
    for (const plan of latest.current.plans.values()) {
      const bounds = territoryBounds(plan, teamId)
      if (!bounds) continue
      const rim = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top) * 0.35
      const { left, top, right, bottom } = bounds
      hand.current?.show({ left: left - rim, top: top - rim, right: right + rim, bottom: bottom + rim })
    }
  }, [])
  // The team the page asked to show, until its card is open: the flight has to know what the card covers.
  const wanted = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!hand.current) return
    hand.current.insets = insets
    const shown = wanted.current === chosen
    wanted.current = null
    if (!chosen) return
    if (shown) return flyTo(chosen)
    // A card that opens over the land pressed makes the map step aside.
    const { plans } = latest.current
    const place = [...plans.values()].map((plan) => placesOf(plan).get(chosen)?.[0]).find((found) => found)
    if (place) hand.current.uncover(place.x, place.y, place.radius)
  }, [chosen, insets, flyTo])

  useImperativeHandle(handle, () => ({
    showLand: (code) => hand.current?.show(boundsFor(code, hand.current.upright())),
    showTeam: (teamId) => {
      if (teamId === chosen) flyTo(teamId)
      else wanted.current = teamId
    },
    zoom: (factor) => hand.current?.zoom(factor),
  }))

  const under = pointed ? [...plans.values()].flatMap(({ teams }) => teams).find(({ id }) => id === pointed) : null
  return (
    <>
      <canvas
        ref={canvas}
        className="tm-canvas"
        {...(still
          ? { role: "img", "data-still": "", "aria-label": text("Bản đồ các đội", "Map of the teams") }
          : {
              role: "application",
              "data-over": pointed ? "" : undefined,
              tabIndex: 0,
              onKeyDown: (event) => {
                if (event.key === "Escape") onChoose?.(null)
              },
              "aria-label": text(
                "Bản đồ các đội. Phím mũi tên để di chuyển, phím + và − để phóng to và thu nhỏ. Danh sách các đội ở ngay sau bản đồ.",
                "Map of the teams. Arrow keys move it, + and − zoom. The list of the teams follows the map.",
              ),
            })}
      />
      <div ref={tip} className="tm-tip" hidden={!under} aria-hidden="true">
        {under && (
          <span>
            <b>{under.name}</b> {Math.max(1, Math.round(under.share * 100))}%
          </span>
        )}
      </div>
    </>
  )
}
