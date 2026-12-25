// The eyes the reader has planted on the map, whose sight the board shows and a note about it, as the address keeps
// them: a link holds the whole formation. No React and no DOM, so it runs under `node --test`.

import type { MapPoint, Side } from "@aov/ui/lib/battle-map"
import type { Statue, View } from "@aov/ui/lib/map-sight"

export interface Formation {
  /** Whose sight the board shows; none leaves the map as bright as it is. */
  view: View | null
  /** The eyes of both sides. An eye goes by its place in this list, as one without a hero has no name. */
  statues: readonly Statue[]
  note: string
}

export const SIDES: readonly Side[] = ["BLUE", "RED"]
const VIEWS: readonly View[] = [...SIDES, "BOTH"]
/** A team. */
export const MOST = 5
/** Enough for what a formation is for, and short enough for a link. */
export const NOTE = 280

/** What the address says of it, under these names. */
export type Written = Record<"sight" | "blue" | "red" | "note", string | null>

/** Between the parts of a team, one of the few signs an address keeps as they are, and an eye without a hero. */
const BETWEEN = "*"
const NOBODY = "-"

const within = (value: number) => Math.max(0, Math.min(100, value))

/** A team as the address has it: every eye by its hero, with its place in tenths of a percent. */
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
  view: VIEWS.find((view) => view === sight?.toUpperCase()) ?? null,
  statues: [...readTeam(blue, "BLUE"), ...readTeam(red, "RED")],
  note: (note ?? "").slice(0, NOTE),
})

/** What the address says of a formation. */
export function writeFormation({ view, statues, note }: Formation): Written {
  const team = (each: Side) =>
    statues
      .filter((statue) => statue.side === each)
      .flatMap(({ hero, x, y }) => [hero ?? NOBODY, Math.round(x * 10), Math.round(y * 10)])
      .join(BETWEEN) || null
  return {
    sight: view?.toLowerCase() ?? null,
    blue: team("BLUE"),
    red: team("RED"),
    note: note.trim() ? note.slice(0, NOTE) : null,
  }
}

export const teamOf = ({ statues }: Formation, side: Side) => statues.filter((statue) => statue.side === side)

/** How near two eyes of a side are when the second is the same press again, in percent of the map. */
const SAME = 1.5

/**
 * The formation with one eye more for a side, unless it has all of its own or one right there; the board then shows
 * somebody's sight.
 */
export function planted(formation: Formation, side: Side, { x, y }: MapPoint): Formation {
  const own = teamOf(formation, side)
  if (own.length >= MOST || own.some((eye) => Math.hypot(eye.x - x, eye.y - y) < SAME)) return formation
  const eye = { hero: null, side, x: within(x), y: within(y) }
  return { ...formation, view: formation.view ?? side, statues: [...formation.statues, eye] }
}

/** The first of some places where a side has nobody yet. */
export const openPlace = (formation: Formation, side: Side, places: readonly MapPoint[]): MapPoint =>
  places.find((place) => !teamOf(formation, side).some(({ x, y }) => Math.hypot(place.x - x, place.y - y) < 3)) ?? {
    x: 50,
    y: 50,
  }

/** Gives an eye a hero. One the side has already comes over from its own eye, which takes the hero that was here. */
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
