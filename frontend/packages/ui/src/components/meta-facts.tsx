import type { ReactNode } from "react"
import "./meta-facts.css"

/**
 * How a row of short facts is drawn, in place of joining them with a middle dot:
 * - `icons`: a small picture before each value, the values apart by space alone (cards, short lines);
 * - `chips`: each value on a small plate (states, dense rows of Admin);
 * - `pairs`: a small capital label over each value, a thin rule between them (page heads, where there is room).
 */
export type MetaFactsLook = "icons" | "chips" | "pairs"

/** A colour that carries meaning: the app's accent, done or current, needs a look, wrong or removed. */
export type MetaFactTone = "accent" | "good" | "warn" | "bad"

export type MetaFact = {
  /** Kept apart from the value so a list can reorder without React losing track; the place in the row otherwise. */
  key?: string
  value: ReactNode
  /** What the value is: drawn over it in `pairs`, read out before it by screen readers in the other looks. */
  label?: ReactNode
  /** A small picture before the value in `icons` and `chips`; decoration only, the label names the fact. */
  icon?: ReactNode
  tone?: MetaFactTone
  /** Hover text, for a value that is cut short or needs a word more. */
  title?: string
}

/** A fact left out of the row: callers write `cond && { … }` instead of filtering. */
type Absent = false | null | undefined | "" | 0

function present(fact: MetaFact | Absent): fact is MetaFact {
  return !!fact && fact.value != null && fact.value !== false && fact.value !== ""
}

/**
 * Short facts about one thing (season and date of a patch, team and lane of a player, state of a revision) as a list
 * the eye can split at a glance. Renders nothing when no fact is left. It is a list of spans, so it may sit inside a
 * heading, a paragraph or a link as well as in a block.
 */
export function MetaFacts({
  facts,
  look = "icons",
  className,
  label,
  oneLine = false,
}: {
  facts: readonly (MetaFact | Absent)[]
  look?: MetaFactsLook
  className?: string
  /** Keeps the row on one line and cuts the last values short, for rows of a fixed height (search results, lists). */
  oneLine?: boolean
  /** Names the whole row for screen readers, when the text around it does not. */
  label?: string
}) {
  const shown = facts.filter(present)
  if (shown.length === 0) return null
  return (
    <span
      role="list"
      aria-label={label}
      className={className ? `aov-facts ${className}` : "aov-facts"}
      data-look={look}
      data-one-line={oneLine || undefined}
    >
      {shown.map((fact, at) => (
        <span role="listitem" key={fact.key ?? at} className="aov-fact" data-tone={fact.tone} title={fact.title}>
          {look === "pairs" ? (
            <span className="aov-fact-label">{fact.label}</span>
          ) : (
            <>
              {fact.icon && (
                <span className="aov-fact-icon" aria-hidden="true">
                  {fact.icon}
                </span>
              )}
              {fact.label && <span className="sr-only">{fact.label}: </span>}
            </>
          )}
          <span className="aov-fact-value">{fact.value}</span>
        </span>
      ))}
    </span>
  )
}

/** A count beside a word ("Video 3", "Left out 4") on a small plate of its own, instead of after a middle dot. */
export function MetaCount({ value }: { value: ReactNode }) {
  return <span className="aov-count">{value}</span>
}
