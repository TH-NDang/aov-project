import { LabelMarkTip, RESULT_FACES } from "@aov/ui/components/label-mark"
import { cn } from "@aov/ui/lib/utils"
import "./result-mark.css"

/**
 * How a team came out of a game, drawn as Stream draws it: VICTORY for the team that won it, DEFEAT for the one that
 * lost it, each saying what it means when pointed at. In a tight place (`compact`) the picture alone; inside a button
 * (`inside`) a press goes on to the button. The place it stands in may size it (--result-mark-size).
 */
export function ResultMark({
  won,
  compact = false,
  inside = false,
  className,
}: {
  won: boolean
  compact?: boolean
  inside?: boolean
  className?: string
}) {
  return (
    <span className={cn("esp-result-mark", className)}>
      <LabelMarkTip
        face={won ? RESULT_FACES.victory : RESULT_FACES.defeat}
        look={compact ? "glyph" : "word"}
        long={won ? "Thắng ván" : "Thua ván"}
        more={won ? "Đội thắng ván này." : "Đội thua ván này."}
        inside={inside}
      />
    </span>
  )
}
