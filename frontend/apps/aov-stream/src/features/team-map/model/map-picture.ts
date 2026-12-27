import type { MapTeam } from "../../../lib/team-influence.ts"
import { placesOf, type LandPlan } from "./land-plan.ts"
import type { LogoPlace } from "./logo-places.ts"
import { territoriesOf, type Site } from "./territories.ts"

/** A place for a logo as it is drawn now: it fades while the borders move. */
export type ShownPlace = LogoPlace & { opacity: number }
export type ShownTerritory = {
  team: MapTeam
  outline: number[]
  borders: number[][]
  /** Where the logo stands largest. */
  main: ShownPlace | null
  /** The smaller places around it. */
  rest: ShownPlace[]
}

const shown = (place: LogoPlace | undefined, opacity = 1): ShownPlace | null => (place ? { ...place, opacity } : null)

/** What the map draws of a country at rest. */
export function pictureOf(plan: LandPlan): ShownTerritory[] {
  const { shape, teams, sites } = plan
  const places = placesOf(plan)
  const byId = new Map(teams.map((team) => [team.id, team]))
  return territoriesOf(sites, shape.bounds, shape.size, shape.wobble).map(({ id, outline, borders }) => {
    const [main, ...rest] = places.get(id) ?? []
    return {
      team: byId.get(id)!,
      outline,
      borders,
      main: shown(main),
      rest: rest.map((place) => ({ ...place, opacity: 1 })),
    }
  })
}

/** The weight with which a site has just no land among the others. */
const nothingAmong = (sites: readonly Site[], { x, y, weight }: Site) =>
  sites.length ? -Math.min(...sites.map((other) => (x - other.x) ** 2 + (y - other.y) ** 2 - other.weight)) : weight

/**
 * What the map draws on the way from one moment to another: the borders move, teams that come grow out of a point and
 * those that go shrink into one. The small logos step aside meanwhile.
 */
export function pictureBetween(from: LandPlan, to: LandPlan, part: number): ShownTerritory[] {
  const { shape } = to
  const [before, after] = [from, to].map(({ sites }) => new Map(sites.map((site) => [site.id, site])))
  const teams = new Map([...from.teams, ...to.teams].map((team) => [team.id, team]))
  const mix = (a: number, b: number) => a + (b - a) * part
  const sites = [...teams.keys()].map((id): Site => {
    const [old, next] = [before!.get(id), after!.get(id)]
    const start = old ?? { ...next!, weight: nothingAmong(from.sites, next!) }
    const end = next ?? { ...old!, weight: nothingAmong(to.sites, old!) }
    return { id, x: mix(start.x, end.x), y: mix(start.y, end.y), weight: mix(start.weight, end.weight) }
  })
  const early = part < 0.5
  const opacity = Math.abs(part - 0.5) * 2
  return territoriesOf(sites, shape.bounds, shape.size, shape.wobble).map(({ id, outline, borders }) => {
    const [old, next] = [placesOf(from).get(id)?.[0], placesOf(to).get(id)?.[0]]
    const [start, end] = [old ?? { ...next!, radius: 0 }, next ?? { ...old!, radius: 0 }]
    const main =
      old || next
        ? {
            x: mix(start.x, end.x),
            y: mix(start.y, end.y),
            radius: mix(start.radius, end.radius),
            opacity: 1,
          }
        : null
    const rest = (placesOf(early ? from : to).get(id) ?? []).slice(1).map((place) => ({ ...place, opacity }))
    return { team: teams.get(id)!, outline, borders, main, rest }
  })
}
