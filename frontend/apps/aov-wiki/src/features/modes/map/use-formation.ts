import { useMemo, useState } from "react"
import type { MapContent, MapPoint, Side } from "@aov/ui/lib/battle-map"
import { rolesOf } from "@aov/ui/lib/map-roles"
import { freeGround, mirrored, type View, type Watch } from "@aov/ui/lib/map-sight"
import {
  moved,
  named,
  openPlace,
  planted,
  readFormation,
  without,
  writeFormation,
  type Formation,
} from "./map-formation"

const EMPTY: Formation = { view: null, statues: [], note: "" }

/** The eyes and the sight the address asks for, with every way the reader changes them; the address keeps it all. */
export function useFormation(
  content: MapContent,
  address: URLSearchParams,
  fallen: ReadonlySet<string>,
  update: (changes: Record<string, string | null>) => void,
) {
  const [sight, blue, red, note] = [address.get("sight"), address.get("blue"), address.get("red"), address.get("note")]
  const formation = useMemo(() => readFormation({ sight, blue, red, note }), [sight, blue, red, note])
  const { view, statues } = formation
  const watch = useMemo<Watch | null>(
    () => view && { content, view, fallen, statues },
    [content, view, fallen, statues],
  )
  // The side a press on the map plants an eye for.
  const [team, setTeam] = useState<Side>(view === "RED" ? "RED" : "BLUE")
  const free = useMemo(() => freeGround(content), [content])
  const keep = (next: Formation) => update(writeFormation(next))
  return {
    formation,
    /** What the board needs to show the sight asked for, or null while it shows none. */
    watch,
    team,
    setTeam,
    /** The place itself, or the nearest one beside the wall it lies in. */
    free,
    look: (next: View | null) => {
      if (next && next !== "BOTH") setTeam(next)
      keep({ ...formation, view: next })
    },
    /** An eye for a side where the reader pressed, else at the first place its roles play. */
    plant: (side: Side, place?: MapPoint) => {
      const own = place ? [] : rolesOf(content).flatMap(({ spots }) => spots.slice(0, 1).map((spot) => spot.place))
      const at = place ?? openPlace(formation, side, side === "RED" ? own.map(mirrored) : own)
      setTeam(side)
      keep(planted(formation, side, free(at)))
    },
    name: (index: number, hero: string) => keep(named(formation, index, hero)),
    /** Moves an eye to a place, or takes it off the map without one. */
    move: (index: number, to: MapPoint | null) =>
      keep(to ? moved(formation, index, free(to)) : without(formation, index)),
    note: (next: string) => keep({ ...formation, note: next }),
    clear: () => keep({ ...EMPTY, view }),
  }
}
