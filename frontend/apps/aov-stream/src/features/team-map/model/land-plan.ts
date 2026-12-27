import type { MapTeam, LandCode } from "../../../lib/team-influence.ts"
import { boundsOf, insideRings, landGrid, type LandGrid } from "./land-grid.ts"
import { LANDS, mapPoint } from "./lands.ts"
import { logoPlaces, type LogoPlace } from "./logo-places.ts"
import { divideLand, ownerOnMap, type Site, type TerritoryWish } from "./territories.ts"
import { wobbleOf, type Wobble } from "./wobble.ts"

/** What of a country never changes: its cells, and how its borders bend. */
export type LandShape = {
  code: LandCode
  bounds: { left: number; top: number; right: number; bottom: number }
  grid: LandGrid
  /** How wide a territory of the country usually is. */
  size: number
  wobble: Wobble
}

/**
 * A country divided among its teams at a moment. Land that no team has won has a site of its own, the last one, under
 * the name FREE.
 */
export type LandPlan = { shape: LandShape; teams: MapTeam[]; sites: Site[] }
export const FREE = ""
/** The least part of a country that is worth leaving to nobody. */
const LEAST_FREE = 0.01
/** Where free land lies when it can choose: in the far east of Indonesia, so the teams stand where the map opens. */
const FREE_SEATS: Partial<Record<LandCode, [number, number]>> = { ID: mapPoint(137, -4) }

/** Cells enough for the smallest territory to hold a logo. */
const CELLS = 14_000

const shapes = new Map<LandCode, LandShape>()
export function landShape(code: LandCode): LandShape {
  const known = shapes.get(code)
  if (known) return known
  const rings = LANDS[code]
  const grid = landGrid(rings, CELLS)
  const size = Math.sqrt((grid.count * grid.cell ** 2) / 12)
  const shape = { code, bounds: boundsOf(rings), grid, size, wobble: wobbleOf(size) }
  shapes.set(code, shape)
  return shape
}

/**
 * Where a team stands in its country when its home is beyond doubt: a team named after its city or its school. The
 * others are placed where there is room, which says nothing about their homes.
 */
const SEATS: Record<string, [number, number]> = {
  "buriram-united-esports": mapPoint(103.1, 14.99),
  "saigon-phantom": mapPoint(106.7, 10.9),
  "fpt-polytechnic": mapPoint(105.75, 21.1),
}

/** Divides a country among its teams; those of `before` stay where they stood. */
export function planLand(code: LandCode, teams: MapTeam[], before?: LandPlan): LandPlan {
  const shape = landShape(code)
  const wishes = teams.map(({ id, code: team, share }): TerritoryWish => ({ id, share, seat: SEATS[team ?? ""] }))
  const free = 1 - teams.reduce((sum, { share }) => sum + share, 0)
  if (free > LEAST_FREE) wishes.push({ id: FREE, share: free, seat: FREE_SEATS[code] })
  const sites = divideLand(shape.grid, wishes, new Map(before?.sites.map((site) => [site.id, site])))
  return { shape, teams, sites }
}

const placed = new WeakMap<LandPlan, Map<string, LogoPlace[]>>()
/** The places of every team's logos in a plan, found when the plan is first drawn. */
export function placesOf(plan: LandPlan): Map<string, LogoPlace[]> {
  const known = placed.get(plan)
  if (known) return known
  const places = logoPlaces(plan.shape.grid, plan.sites, plan.shape.wobble)
  placed.set(plan, places)
  return places
}

/** The part of the map a territory takes, from the places of its logos. */
export function territoryBounds(plan: LandPlan, teamId: string): LandShape["bounds"] | null {
  const places = placesOf(plan).get(teamId) ?? []
  if (!places.length) return null
  return {
    left: Math.min(...places.map(({ x, radius }) => x - radius)),
    top: Math.min(...places.map(({ y, radius }) => y - radius)),
    right: Math.max(...places.map(({ x, radius }) => x + radius)),
    bottom: Math.max(...places.map(({ y, radius }) => y + radius)),
  }
}

/** The team whose land a place of the map is; with `reach`, also of a coast that near. */
export function teamAt(plans: ReadonlyMap<LandCode, LandPlan>, x: number, y: number, reach = 0): string | null {
  const steps = [
    [0, 0],
    ...(reach
      ? [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [0.7, 0.7],
          [-0.7, 0.7],
          [0.7, -0.7],
          [-0.7, -0.7],
        ]
      : []),
  ]
  for (const [stepX, stepY] of steps) {
    const [atX, atY] = [x + stepX! * reach, y + stepY! * reach]
    for (const { shape, sites } of plans.values()) {
      const { left, top, right, bottom } = shape.bounds
      if (atX < left || atX > right || atY < top || atY > bottom || !insideRings(LANDS[shape.code], atX, atY)) continue
      return sites[ownerOnMap(sites, shape.wobble, atX, atY)]?.id || null
    }
  }
  return null
}
