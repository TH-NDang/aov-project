import { LaneMark } from "@aov/ui/components/battle-map-glyph"
import type { MapLane } from "@aov/ui/lib/battle-map"
import { halfOf, type Role, type RoleSpot } from "@aov/ui/lib/map-roles"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { MapChoice } from "./map-choice"
import { placedRole } from "./map-names"
import "./map-roles.css"

/** The half of the map a place is in, which tells the places of a role apart. */
const halfName = ({ place }: RoleSpot): readonly [vi: string, en: string] =>
  halfOf(place) === "caesar" ? ["Phía Caesar", "Caesar side"] : ["Phía Rồng", "Dragon side"]

/** Said of a role whose player picks one of its places. */
const PICK_ONE = ["Chọn 1 chỗ", "Pick one"] as const

/**
 * The five roles over the places they play, the way the game shows them when it deals them out before a match: a plate
 * with the role's mark on a beam of light. A role whose player picks a place has a plate with a dashed frame at each. A
 * press opens the text of the role, with the light on the way to that place.
 */
export function MapRoles({
  roles,
  open,
  picked,
  glow,
  dim,
  onPick,
}: {
  roles: readonly Role[]
  open: MapLane | null
  /** Which place of the open role the light leads to. */
  picked: number
  /** The one a list points at. */
  glow: string | null
  /** Draws them faint while the board speaks of something else. */
  dim: boolean
  onPick?: (code: string, spot: number) => void
}) {
  const text = useWikiText()
  return roles.flatMap(({ lane, spots }) =>
    spots.map((spot, index) => {
      const choice = spots.length > 1
      const half = text(...halfName(spot))
      return (
        <WikiTip key={`${lane.code}.${index}`} title={lane.name} line={choice && `${text(...PICK_ONE)}: ${half}`}>
          <button
            type="button"
            className="wiki-map-role"
            aria-pressed={open === lane && picked === index}
            aria-label={choice ? `${lane.name}, ${half}` : lane.name}
            data-choice={choice || undefined}
            data-other={(open === lane && picked !== index) || undefined}
            data-glow={glow === lane.code || undefined}
            data-dim={dim || undefined}
            onClick={() => onPick?.(lane.code, index)}
            {...placedRole(spot.place, choice)}
          >
            <i className="wiki-map-role-beam" />
            <span className="wiki-map-role-plate">
              <LaneMark lane={lane} size={20} />
            </span>
          </button>
        </WikiTip>
      )
    }),
  )
}

/** In the card of a role with several places: which one the light on the board leads to. */
export function RoleChoice({ role, picked, onPick }: { role: Role; picked: number; onPick: (spot: number) => void }) {
  const text = useWikiText()
  return (
    <MapChoice
      name={text(...PICK_ONE)}
      options={role.spots.map((spot, index) => ({ value: index, label: text(...halfName(spot)) }))}
      value={picked}
      onChange={onPick}
    />
  )
}
