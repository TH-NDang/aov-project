import { useStreamLocale } from "../../../components/stream-locale"
import { matchSides } from "../../../lib/match-schedule"
import type { FormMark } from "../../../lib/standings-model"
import { Tip } from "../../../components/stream-tip"
import "./form-marks.css"

/** The last results of a team, oldest first, each by its letter: T (W) for a win, B (L) for a loss. */
export function FormMarks({ marks }: { marks: FormMark[] }) {
  const { text, languageTag } = useStreamLocale()
  return (
    <span className="tn-form">
      {marks.map(({ entry, won }) => {
        const [a, b] = matchSides(entry, languageTag)
        const result = won ? text("Thắng", "Win") : text("Thua", "Loss")
        return (
          <Tip key={entry.match.key} label={`${result}: ${a.name} ${a.score}–${b.score} ${b.name}`}>
            <i data-won={won || undefined}>
              <span aria-hidden="true">{won ? text("T", "W") : text("B", "L")}</span>
              <span className="sr-only">{result}</span>
            </i>
          </Tip>
        )
      })}
    </span>
  )
}
