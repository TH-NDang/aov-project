import type { CSSProperties } from "react"
import { LaneMark } from "@aov/ui/components/battle-map-glyph"
import { SIDE_NAMES, type MapContent } from "@aov/ui/lib/battle-map"
import { halfOf, type Role, type RoleSpot } from "@aov/ui/lib/map-roles"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { MapChoice } from "./map-choice"
import { asideOf, placedRole } from "./map-names"
import "./map-roles.css"

/** The half of the map a place is in, which tells the places of a role apart. */
const halfName = ({ place }: RoleSpot): readonly [vi: string, en: string] =>
  halfOf(place) === "caesar" ? ["Phía Caesar", "Caesar side"] : ["Phía Rồng", "Dragon side"]

/** Said of a role whose player picks one of its places. */
const PICK_ONE = ["Chọn 1 chỗ", "Pick one"] as const

/**
 * The five roles of each side over the places they play, the way the game shows them when it deals them out before a
 * match: a plate in the colour of the side with the role's mark, on a beam of light. A role whose player picks a place has
 * a plate with a dashed frame at each, and where both sides go to one place their plates stand side by side. A press
 * opens the text of the role, with the light on the way to that place from the base of its side.
 */
export function MapRoles({
  content,
  roles,
  open,
  picked,
  glow,
  dim,
  onPick,
}: {
  content: MapContent
  roles: readonly Role[]
  open: Role | null
  /** Which place of the open role the light leads to. */
  picked: number
  /** The one a list points at. */
  glow: string | null
  /** Draws them faint while the board speaks of something else. */
  dim: boolean
  onPick?: (role: Role, spot: number) => void
}) {
  const text = useWikiText()
  return roles.flatMap((role) => {
    const { lane, side, spots } = role
    const name = `${lane.name}, ${text(...SIDE_NAMES[side]).toLowerCase()}`
    return spots.map((spot, index) => {
      const choice = spots.length > 1
      const half = text(...halfName(spot))
      return (
        <WikiTip
          key={`${lane.code}.${side}.${index}`}
          title={name}
          line={choice && `${text(...PICK_ONE)}: ${half}`}
          hint={text("Bấm để xem đường đi", "Press to see the way there")}
        >
          <button
            type="button"
            className="wiki-map-role"
            aria-pressed={open === role && picked === index}
            aria-label={choice ? `${name}, ${half}` : name}
            data-side={side}
            data-choice={choice || undefined}
            data-other={(open === role && picked !== index) || undefined}
            data-glow={glow === lane.code || undefined}
            data-dim={dim || undefined}
            style={{ "--aside": asideOf(content, role, spot, roles) } as CSSProperties}
            onClick={() => onPick?.(role, index)}
            {...placedRole(spot.place, choice)}
          >
            <i className="wiki-map-role-beam" />
            <span className="wiki-map-role-plate">
              <LaneMark lane={lane} size={20} />
            </span>
          </button>
        </WikiTip>
      )
    })
  })
}

/** Whose role it is, under its name in the card. */
export function RoleSide({ role: { side } }: { role: Role }) {
  const text = useWikiText()
  return (
    <span className="wiki-map-role-side" data-side={side}>
      {text(...SIDE_NAMES[side])}
    </span>
  )
}

/** In the card of a role with several places: which one the light on the board leads to. */
export function RoleChoice({ role, picked, onPick }: { role: Role; picked: number; onPick: (spot: number) => void }) {
  const text = useWikiText()
  return (
    <MapChoice
      name={text(...PICK_ONE)}
      // The same order for every role of both sides.
      options={role.spots
        .map((spot, index) => ({ value: index, label: text(...halfName(spot)), half: halfOf(spot.place) }))
        .sort((one, other) => one.half.localeCompare(other.half))}
      value={picked}
      onChange={onPick}
    />
  )
}
