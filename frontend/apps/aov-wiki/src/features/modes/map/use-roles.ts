import { useMemo, useState } from "react"
import type { MapContent, MapLane, MapPoint, Side } from "@aov/ui/lib/battle-map"
import { litWays, rolesOf, type LitWay, type Role } from "@aov/ui/lib/map-roles"

const NO_WAYS: readonly LitWay[] = []

/**
 * The roles of both sides of a map, and for the one that is open whose it is, which of its places the reader has picked
 * and the ways there. Another role opens for the side that was pressed last, at first the blue one.
 */
export function useRoles(content: MapContent, lane: MapLane | null) {
  const roles = useMemo(() => rolesOf(content), [content])
  const [choice, setChoice] = useState<{ code: string; side: Side; spot: number } | null>(null)
  const side = choice?.side ?? "BLUE"
  const open = lane && roles.find((role) => role.lane === lane && role.side === side)
  const picked = choice && choice.code === lane?.code ? choice.spot : 0
  const ways = useMemo(() => (open ? litWays(open, picked) : NO_WAYS), [open, picked])
  // The card stands beside the place furthest to the right, so it hides none of them and stays when another is picked.
  const places = open?.spots.map(({ place }) => place) ?? []
  const beside = places.reduce<MapPoint | null>((last, place) => (last && last.x >= place.x ? last : place), null)
  return {
    roles,
    open,
    picked,
    pick: ({ lane: { code }, side }: Role, spot: number) => setChoice({ code, side, spot }),
    ways,
    place: open?.spots[picked]?.place ?? null,
    beside,
    isChoice: places.length > 1,
  }
}
