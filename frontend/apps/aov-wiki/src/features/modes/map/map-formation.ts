// The heroes the reader has put on the map, whose sight the board shows and a note about it, as the address keeps them:
// a link holds the whole formation. No React and no DOM, so it runs under `node --test`.

import type { MapPoint, Side } from "@aov/ui/lib/battle-map"
import type { Statue } from "@aov/ui/lib/map-sight"

export interface Formation {
  /** The side whose sight the board shows; none leaves the map as bright as it is. */
  side: Side | null
  statues: readonly Statue[]
  note: string
}

export const SIDES: readonly Side[] = ["BLUE", "RED"]
/** A team. */
export const MOST = 5
/** Enough for what a formation is for, and short enough for a link. */
export const NOTE = 280

/** What the address says of it, under these names. */
export type Written = Record<"sight" | "blue" | "red" | "note", string | null>

/** Between the parts of a team, one of the few signs an address keeps as they are. */
const BETWEEN = "*"

const within = (value: number) => Math.max(0, Math.min(100, value))

/** A team as the address has it: every hero with its place in tenths of a percent. */
function readTeam(written: string | null, side: Side): Statue[] {
  const parts = written?.split(BETWEEN) ?? []
  return Array.from({ length: Math.min(MOST, Math.floor(parts.length / 3)) }, (_, index) => {
    const [hero = "", x, y] = parts.slice(index * 3)
    return { hero, side, x: within(Number(x) / 10), y: within(Number(y) / 10) }
  }).filter(({ hero, x, y }) => /^[a-z0-9-]+$/i.test(hero) && Number.isFinite(x) && Number.isFinite(y))
}

export const readFormation = ({ sight, blue, red, note }: Written): Formation => ({
  side: SIDES.find((side) => side === sight?.toUpperCase()) ?? null,
  statues: [...readTeam(blue, "BLUE"), ...readTeam(red, "RED")],
  note: (note ?? "").slice(0, NOTE),
})

/** What the address says of a formation. */
export function writeFormation({ side, statues, note }: Formation): Written {
  const team = (each: Side) =>
    statues
      .filter((statue) => statue.side === each)
      .flatMap(({ hero, x, y }) => [hero, Math.round(x * 10), Math.round(y * 10)])
      .join(BETWEEN) || null
  return {
    sight: side?.toLowerCase() ?? null,
    blue: team("BLUE"),
    red: team("RED"),
    note: note.trim() ? note.slice(0, NOTE) : null,
  }
}

/** The team with one hero more, or another in place of one, who then stands where that one stood. */
export function joined(
  formation: Formation,
  side: Side,
  hero: string,
  { instead, places }: { instead?: string; places: readonly MapPoint[] },
): Formation {
  const { statues } = formation
  if (statues.some((statue) => statue.side === side && statue.hero === hero)) return formation
  const isOld = (statue: Statue) => statue.side === side && statue.hero === instead
  if (statues.some(isOld))
    return { ...formation, statues: statues.map((statue) => (isOld(statue) ? { ...statue, hero } : statue)) }
  const team = statues.filter((statue) => statue.side === side)
  if (team.length >= MOST) return formation
  const free = places.find((place) => !team.some(({ x, y }) => Math.hypot(place.x - x, place.y - y) < 3))
  const { x, y } = free ?? { x: 50, y: 50 }
  return { ...formation, side: formation.side ?? side, statues: [...statues, { hero, side, x, y }] }
}

const isOne = (statue: Statue, { side, hero }: Pick<Statue, "side" | "hero">) =>
  statue.side === side && statue.hero === hero

export const moved = (formation: Formation, one: Statue, to: MapPoint): Formation => ({
  ...formation,
  statues: formation.statues.map((statue) =>
    isOne(statue, one) ? { ...statue, x: within(to.x), y: within(to.y) } : statue,
  ),
})

export const without = (formation: Formation, one: Pick<Statue, "side" | "hero">): Formation => ({
  ...formation,
  statues: formation.statues.filter((statue) => !isOne(statue, one)),
})
