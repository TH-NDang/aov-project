import { memo } from "react"
import { marksOf } from "../../../lib/watch-bar"
import type { BarCell } from "../../../lib/watch-types"
import "./story-marks.css"

/** Pixels of the line both teams share. */
export const AXIS = 2

/**
 * The marks of a game: above the line what one team did, below it the other, as far as it is recorded. Nothing here
 * follows the video, so they are drawn again only when the record changes.
 */
export const StoryMarks = memo(function StoryMarks({
  cell,
  lane,
}: {
  cell: BarCell
  /** The height of the lane of a team. */
  lane: number
}) {
  return (
    <svg className="tn-story-marks" width={Math.ceil(cell.width)} height={lane * 2 + AXIS} aria-hidden="true">
      {marksOf(cell).map(({ x, team, height: tall }, index) => {
        const height = Math.min(tall, lane)
        return (
          <rect
            key={index}
            // A whole pixel keeps a thin mark sharp.
            x={Math.max(0, Math.round(x - cell.mark / 2))}
            y={team === "A" ? lane - height : team === "B" ? lane + AXIS : lane + (AXIS - height) / 2}
            width={cell.mark}
            height={height}
            rx={1}
          />
        )
      })}
    </svg>
  )
})
