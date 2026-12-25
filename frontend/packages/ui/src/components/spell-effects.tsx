import type { ReactNode } from "react"
import { spellTextParts } from "@aov/ui/lib/spell-text"
import "./spell-effects.css"

/** A line of plain text with its figures brought forward and what it adds in brackets kept quiet. */
function EffectText({ line }: { line: string }) {
  return spellTextParts(line).map((part, index) =>
    part.kind === "figure" ? (
      <b key={index}>{part.text}</b>
    ) : part.kind === "aside" ? (
      <span key={index} className="aov-spell-aside">
        {part.text}
      </span>
    ) : (
      part.text
    ),
  )
}

/**
 * What a talent does, one effect a line (`spellEffectLines`), so nobody has to pick the figures out of a paragraph.
 * How it keeps its charges (`spellChargesText`) comes last, with `pips` in the place of the mark. It is a list of spans, so it may sit inside a link.
 */
export function SpellEffects({
  lines,
  charges,
  pips,
  renderLine,
  className,
}: {
  lines: readonly string[]
  charges?: string | null
  pips?: ReactNode
  /** Draws a line in another way, such as rich text whose names open their cards. */
  renderLine?: (line: string) => ReactNode
  className?: string
}) {
  if (lines.length === 0 && !charges) return null
  return (
    <span role="list" className={className ? `aov-spell-effects ${className}` : "aov-spell-effects"}>
      {lines.map((line, index) => (
        <span role="listitem" key={index} className="aov-spell-effect">
          {renderLine ? renderLine(line) : <EffectText line={line} />}
        </span>
      ))}
      {charges && (
        <span role="listitem" className="aov-spell-effect" data-charges="">
          {pips}
          <span>
            <EffectText line={charges} />
          </span>
        </span>
      )}
    </span>
  )
}
