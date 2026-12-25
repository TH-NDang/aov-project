import type { ReactNode } from "react"
import { Section } from "./section"
import "./stats-group.css"

/**
 * One kind of thing the statistics tell, under its own name: the heroes, the games or the teams. Its parts stand
 * together under it, and a rule sets it apart from the group before it.
 */
export function StatsGroup({
  id,
  title,
  note,
  control,
  children,
}: {
  /** The id of its heading, for a figure of the summary to lead to. */
  id?: string
  title: string
  /** A short line after the title, such as the key of its colours. */
  note?: ReactNode
  control?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="tn-stats-group">
      <Section id={id} title={title} note={note} control={control} rank="group">
        <div className="tn-stats-group-parts">{children}</div>
      </Section>
    </div>
  )
}
