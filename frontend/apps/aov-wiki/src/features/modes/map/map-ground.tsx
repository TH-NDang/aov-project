import type { ModeImage } from "../auto-chess-model"
import {
  isWalked,
  pathOf,
  roundedPath,
  terrainOf,
  type MapArea,
  type MapContent,
  type MapLane,
  type MapPoint,
  type PlacedCallout,
  type TerrainKind,
} from "@aov/ui/lib/battle-map"
import type { SettledGround } from "@aov/ui/lib/map-grounds"
import type { PatrolWay } from "@aov/ui/lib/map-patrol"
import type { LitWay } from "@aov/ui/lib/map-roles"
import type { LaneTower } from "@aov/ui/lib/map-waves"
import { arrowHeads, gatesOf } from "./relief/relief-light"
import "./map-ground.css"

type Outline = readonly MapPoint[]

/** No notes to ring. */
const NONE: never[] = []

/** How far each kind of terrain rounds its corners, in percent of the map: rock and water are soft, the floor less. */
const ROUNDING: Record<TerrainKind, number> = { JUNGLE: 2.5, RIVER: 3, BUSH: 1.5, WALL: 1.2 }

/**
 * The traced ground of the map: the jungle floor with a faint grass grain, the river, bushes, and walls raised off the
 * floor by a cast shadow and a lit top edge.
 */
function Terrain({ content, bushes, lit }: { content: MapContent; bushes: readonly Outline[]; lit: boolean }) {
  const paths = (kind: Exclude<TerrainKind, "BUSH">) =>
    terrainOf(content, kind).map((shape) => roundedPath(shape.outline, ROUNDING[kind]))
  const walls = paths("WALL")
  return (
    <g className="wiki-map-terrain">
      {paths("JUNGLE").map((d, index) => (
        <g key={index}>
          <path className="wiki-map-jungle" d={d} />
          <path className="wiki-map-jungle-grain" d={d} />
        </g>
      ))}
      {paths("RIVER").map((d, index) => (
        <path key={index} className="wiki-map-river" d={d} />
      ))}
      {bushes.map((bush, index) => (
        <path key={index} className="wiki-map-bush" data-lit={lit || undefined} d={roundedPath(bush, ROUNDING.BUSH)} />
      ))}
      <g className="wiki-map-wall-shadow" transform="translate(0.45 0.75)">
        {walls.map((d, index) => (
          <path key={index} d={d} />
        ))}
      </g>
      <g className="wiki-map-wall-rim" transform="translate(-0.2 -0.3)">
        {walls.map((d, index) => (
          <path key={index} d={d} />
        ))}
      </g>
      <g className="wiki-map-wall">
        {walls.map((d, index) => (
          <path key={index} d={d} />
        ))}
      </g>
    </g>
  )
}

/**
 * The battlefield drawn flat, seen from above with the blue base at the bottom left: the ground of the board where the
 * browser cannot draw it in three dimensions.
 */
export function MapGround({
  content,
  images,
  highlightArea,
  highlightLane,
  ways = NONE,
  route,
  faintRoute,
  bushes = NONE,
  litBushes = NONE,
  grounds = NONE,
  guns = NONE,
  callouts = NONE,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  highlightArea?: MapArea | null
  highlightLane?: MapLane | null
  /** The ways of the open role from its base. */
  ways?: readonly LitWay[]
  /** The way a monster walks up and down. */
  route?: PatrolWay | null
  /** Draws that way quietly, for a monster that is not on it at the time shown. */
  faintRoute?: boolean
  /** The outlines of the bushes on the board, and of those the reader points at. */
  bushes?: readonly Outline[]
  litBushes?: readonly Outline[]
  /** The lanes and areas drawn with their edges. */
  grounds?: readonly SettledGround[]
  /** The towers and bases whose reach is drawn. */
  guns?: readonly LaneTower[]
  callouts?: PlacedCallout[]
}) {
  const background = content.backgroundAssetId ? images[content.backgroundAssetId] : undefined
  // Traced terrain draws the river and the jungle itself, so an area only shows when it is chosen.
  const terrain = !background && (content.terrain ?? []).length > 0
  const areas = terrain ? content.areas.filter((area) => highlightArea?.code === area.code) : content.areas
  return (
    <svg
      className="wiki-map-ground"
      data-terrain={terrain || undefined}
      viewBox="0 0 100 100"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <radialGradient id="wiki-map-blue" cx="0" cy="1" r="0.6">
          <stop offset="0" stopColor="var(--aov-wiki-info)" stopOpacity="0.32" />
          <stop offset="1" stopColor="var(--aov-wiki-info)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="wiki-map-red" cx="1" cy="0" r="0.6">
          <stop offset="0" stopColor="var(--aov-wiki-danger)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--aov-wiki-danger)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wiki-map-rock" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" className="wiki-map-rock-light" />
          <stop offset="1" className="wiki-map-rock-dark" />
        </linearGradient>
        <pattern id="wiki-map-grass" width="7" height="7" patternUnits="userSpaceOnUse">
          <path
            className="wiki-map-grass-blade"
            d="M0.8 1.6l0.25-0.6M1.3 1.7l-0.15-0.5M4.6 0.9l0.3-0.55M5.9 3.4l-0.2-0.6M2.7 4.2l0.3-0.6M3.1 4.3l-0.1-0.5M6.2 6.1l0.25-0.55M0.9 5.8l-0.2-0.5M4.1 6.6l0.2-0.5"
          />
        </pattern>
        <filter id="wiki-map-soften" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.35" />
        </filter>
      </defs>
      {background ? (
        <image href={background.url} x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" />
      ) : (
        <rect className="wiki-map-earth" width="100" height="100" />
      )}
      {terrain && <Terrain content={content} bushes={bushes} lit={litBushes.length > 0} />}
      <rect width="100" height="100" fill="url(#wiki-map-blue)" />
      <rect width="100" height="100" fill="url(#wiki-map-red)" />
      {areas.map((area) => (
        <path
          key={area.code}
          className="wiki-map-area"
          data-kind={area.code === "song" ? "river" : area.side ? "side" : "neutral"}
          data-side={area.side ?? undefined}
          data-lit={highlightArea?.code === area.code || undefined}
          d={pathOf(area.outline, true)}
        />
      ))}
      {content.lanes.filter(isWalked).map((lane) => (
        <g
          key={lane.code}
          className="wiki-map-lane"
          data-lit={highlightLane?.code === lane.code || undefined}
          data-faint={(highlightLane && highlightLane.code !== lane.code) || undefined}
        >
          <path className="wiki-map-lane-bed" d={pathOf(lane.path)} />
        </g>
      ))}
      {grounds.map(({ ref, kind, side, rings }) => (
        <path
          key={ref}
          className="wiki-map-ground-edge"
          data-kind={kind}
          data-side={side ?? undefined}
          d={rings.map((ring) => pathOf(ring, true)).join("")}
        />
      ))}
      {guns.map(({ ref, side, x, y, reach }) => (
        <circle key={ref} className="wiki-map-reach" data-side={side} cx={x} cy={y} r={reach} />
      ))}
      {ways.map(({ way, other }, index) => (
        <path
          key={index}
          className="wiki-map-lane-line"
          data-other={other || undefined}
          pathLength={other ? undefined : 1}
          d={pathOf(way)}
        />
      ))}
      {route && (
        <g className="wiki-map-route" data-faint={faintRoute || undefined}>
          {route.leaps.map(({ from, to }, index) => (
            <path key={index} className="wiki-map-leap" d={pathOf([from, to])} />
          ))}
          {gatesOf(route).map(({ x, y, wide }, index) => (
            <circle key={index} className="wiki-map-gate" cx={x} cy={y} r={wide * 0.66} />
          ))}
          {route.stretches.map((stretch, index) => (
            <path key={index} d={pathOf(stretch)} strokeDasharray="1.9 1.7" />
          ))}
          {arrowHeads(route).map((head, index) => (
            <path key={index} d={pathOf(head)} />
          ))}
        </g>
      )}
      {callouts
        .filter((callout) => !callout.ref)
        .map((callout, index) => (
          <circle
            key={index}
            className="wiki-map-callout-ring"
            data-other={callout.other || undefined}
            cx={callout.x}
            cy={callout.y}
            r="3.4"
          />
        ))}
    </svg>
  )
}
