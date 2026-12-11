import type { Side } from "@aov/community-contracts"
import type { TeamView } from "../../model/game-view"
import { TeamLogo } from "../primitives"
import "./pause-control.css"

const SIDES: readonly Side[] = ["BLUE", "RED"]

/**
 * The team that called a pause: a button for each team, blue side first, the one named pressed in its side's colour.
 * A press on the named one takes the name away again. Without `onSide` it only says the team, or nothing.
 */
export function PauseCaller({
  teams,
  side,
  label,
  onSide,
}: {
  teams: Record<Side, TeamView>
  side: Side | null
  /** What the group is to a screen reader, with the clock of the pause. */
  label: string
  onSide?: (side: Side | null) => void
}) {
  if (!onSide) {
    if (!side) return null
    return (
      <span className="esp-pause-team" data-side={side} aria-label={`${teams[side].name} xin tạm dừng`}>
        <TeamLogo team={teams[side]} size={18} />
        <span>{teams[side].shortName}</span>
      </span>
    )
  }
  return (
    <span className="esp-pause-caller" role="group" aria-label={label}>
      {SIDES.map((each) => {
        const pressed = side === each
        return (
          <button
            key={each}
            type="button"
            className="esp-pause-team"
            data-side={each}
            aria-pressed={pressed}
            title={pressed ? "Bấm lại để bỏ" : `${teams[each].name} xin tạm dừng`}
            onClick={() => onSide(pressed ? null : each)}
          >
            <TeamLogo team={teams[each]} size={18} />
            <span>{teams[each].shortName}</span>
          </button>
        )
      })}
    </span>
  )
}
