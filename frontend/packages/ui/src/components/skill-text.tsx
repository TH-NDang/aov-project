import type { ReactNode } from "react"
import { skillRichLine, skillTextLines } from "@aov/ui/lib/skill-text"
import "./skill-text.css"

/**
 * What an ability does, one idea a line (`skillTextLines`): first what it does, then its conditions and notes, smaller
 * and in from the edge. A text that lays itself out in blocks reads as written.
 */
export function SkillText({
  text,
  kind,
  rich,
  className,
}: {
  text: string
  /** The ability's kind; a passive does not name itself again. */
  kind?: string | null
  /** Draws a piece of rich text, such as with its names opening their cards. */
  rich: (value: string) => ReactNode
  className?: string
}) {
  const lines = skillTextLines(text, kind)
  const classes = className ? `aov-skill-text ${className}` : "aov-skill-text"
  if (!lines) return <div className={classes}>{rich(text)}</div>
  return (
    <ul className={classes}>
      {lines.map((line, n) => (
        <li key={n} data-detail={line.detail || undefined}>
          {line.lead && (
            <>
              <strong>{rich(line.lead)}:</strong>{" "}
            </>
          )}
          {rich(skillRichLine(line.text))}
        </li>
      ))}
    </ul>
  )
}
