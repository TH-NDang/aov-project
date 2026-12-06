import { useStreamLocale } from "../../../components/stream-locale"
import "./victory-mark.css"

/**
 * The mark of the team that won a game: the word VICTORY in the gold of the game's own banner, as the game ends with
 * it. Screen readers hear the page's own word for a win. The place it stands in may size it (--victory-size).
 */
export function VictoryMark({ className }: { className?: string }) {
  const { text } = useStreamLocale()
  return (
    <span className={className ? `tn-victory ${className}` : "tn-victory"}>
      <span aria-hidden="true">VICTORY</span>
      <span className="sr-only">{text("Thắng", "Won")}</span>
    </span>
  )
}
