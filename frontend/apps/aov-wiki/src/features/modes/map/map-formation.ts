// The heroes the reader has put on the map, through whose eyes they see it, and a note, as the address keeps
// them: a link holds the whole formation. No React and no DOM, so it runs under `node --test`.

import type { MapPoint, Side } from "@aov/ui/lib/battle-map"
import type { Statue, Viewer } from "@aov/ui/lib/map-sight"

export interface Formation {
  /** Who has to see a place for it to be light, or null for a map without fog. */
  fog: Viewer | null
  /** The heroes of both sides. Each goes by its place in this list, as one that is still to be chosen has no name. */
  statues: readonly Statue[]
  note: string
}

/** A team. */
export const MOST = 5
/** Enough for what a formation is for, and short enough for a link. */
export const NOTE = 280

/** The sides one can look at the map with, in the order they are offered. */
export const VIEWERS: readonly Viewer[] = ["BLUE", "RED", "BOTH"]

/** What the address says of it, under these names. */
export type Written = Record<"sight" | "blue" | "red" | "note", string | null>

/** Between the parts of a team, one of the few signs an address keeps as they are, and one whose hero is still to be chosen. */
const BETWEEN = "*"
const NOBODY = "-"

const within = (value: number) => Math.max(0, Math.min(100, value))

/** A team as the address has it: each by its hero, with its place in tenths of a percent. */
function readTeam(written: string | null, side: Side): Statue[] {
  const parts = written?.split(BETWEEN) ?? []
  return Array.from({ length: Math.min(MOST, Math.floor(parts.length / 3)) }, (_, index) => {
    const [hero = "", x, y] = parts.slice(index * 3)
    return { hero, side, x: within(Number(x) / 10), y: within(Number(y) / 10) }
  })
    .filter(({ hero, x, y }) => /^[a-z0-9-]+$/i.test(hero) && Number.isFinite(x) && Number.isFinite(y))
    .map((statue) => (statue.hero === NOBODY ? { ...statue, hero: null } : statue))
}

export const readFormation = ({ sight, blue, red, note }: Written): Formation => ({
  fog: sight ? (VIEWERS.find((viewer) => viewer.toLowerCase() === sight) ?? "BOTH") : null,
  statues: [...readTeam(blue, "BLUE"), ...readTeam(red, "RED")],
  note: (note ?? "").slice(0, NOTE),
})

/** What the address says of a formation. */
export function writeFormation({ fog, statues, note }: Formation): Written {
  const team = (each: Side) =>
    statues
      .filter((statue) => statue.side === each)
      .flatMap(({ hero, x, y }) => [hero ?? NOBODY, Math.round(x * 10), Math.round(y * 10)])
      .join(BETWEEN) || null
  return {
    sight: fog?.toLowerCase() ?? null,
    blue: team("BLUE"),
    red: team("RED"),
    note: note.trim() ? note.slice(0, NOTE) : null,
  }
}

export const teamOf = ({ statues }: Formation, side: Side) => statues.filter((statue) => statue.side === side)

/** What a place of a side is called in every language while nobody has said which hero stands there: B1 to B5, R1 to R5. */
export const placeName = (side: Side, nth: number) => `${side === "BLUE" ? "B" : "R"}${nth}`

/** How near two heroes of a side are when the second is the same press again, in percent of the map. */
const SAME = 1.5

/** The formation with one hero more for a side, unless it has all of its own or one right there. */
export function planted(formation: Formation, side: Side, { x, y }: MapPoint): Formation {
  const own = teamOf(formation, side)
  if (own.length >= MOST || own.some((one) => Math.hypot(one.x - x, one.y - y) < SAME)) return formation
  const added = { hero: null, side, x: within(x), y: within(y) }
  return { ...formation, statues: [...formation.statues, added] }
}

/** The first of some places where a side has nobody yet. */
export const openPlace = (formation: Formation, side: Side, places: readonly MapPoint[]): MapPoint =>
  places.find((place) => !teamOf(formation, side).some(({ x, y }) => Math.hypot(place.x - x, place.y - y) < 3)) ?? {
    x: 50,
    y: 50,
  }

/** Says which hero one of them is. One the side has already changes places with who was here. */
export function named(formation: Formation, index: number, hero: string): Formation {
  const { statues } = formation
  const { side, hero: was } = statues[index]!
  return {
    ...formation,
    statues: statues.map((statue, at) => {
      if (at === index) return { ...statue, hero }
      return statue.side === side && statue.hero === hero ? { ...statue, hero: was } : statue
    }),
  }
}

export const moved = (formation: Formation, index: number, to: MapPoint): Formation => ({
  ...formation,
  statues: formation.statues.map((statue, at) =>
    at === index ? { ...statue, x: within(to.x), y: within(to.y) } : statue,
  ),
})

export const without = (formation: Formation, index: number): Formation => ({
  ...formation,
  statues: formation.statues.filter((_, at) => at !== index),
})
