import { useMemo } from "react"
import type { MapContent, MapPoint, Side } from "@aov/ui/lib/battle-map"
import { rolesOf } from "@aov/ui/lib/map-roles"
import { mirrored, type Statue, type Watch } from "@aov/ui/lib/map-sight"
import { joined, moved, readFormation, without, writeFormation, type Formation } from "./map-formation"

const NOBODY: Formation = { side: null, statues: [], note: "" }

/** The heroes and the sight the address asks for, with every way the reader changes them; the address keeps it all. */
export function useFormation(
  content: MapContent,
  address: URLSearchParams,
  fallen: ReadonlySet<string>,
  update: (changes: Record<string, string | null>) => void,
) {
  const [sight, blue, red, note] = [address.get("sight"), address.get("blue"), address.get("red"), address.get("note")]
  const formation = useMemo(() => readFormation({ sight, blue, red, note }), [sight, blue, red, note])
  const { side, statues } = formation
  const watch = useMemo<Watch | null>(
    () => side && { content, side, fallen, statues },
    [content, side, fallen, statues],
  )
  const keep = (next: Formation) => update(writeFormation(next))
  return {
    formation,
    /** What the board needs to show the sight of a side, or null while it shows none. */
    watch,
    look: (next: Side | null) => keep({ ...formation, side: next }),
    /** A hero for a side, first at the places its roles play. */
    join: (team: Side, hero: string, instead?: string) => {
      const own = rolesOf(content).flatMap(({ spots }) => spots.slice(0, 1).map(({ place }) => place))
      keep(joined(formation, team, hero, { instead, places: team === "RED" ? own.map(mirrored) : own }))
    },
    /** Moves a hero to a place, or takes it off the map without one. */
    move: (statue: Statue, to: MapPoint | null) => keep(to ? moved(formation, statue, to) : without(formation, statue)),
    note: (note: string) => keep({ ...formation, note }),
    clear: () => keep({ ...NOBODY, side }),
  }
}
