import type { ReactNode } from "react"
import { Section } from "./section"
import "./stats-group.css"

/**
 * One kind of thing the statistics tell, under its own name: the heroes, the games or the teams. Its parts stand
 * together under it, and a rule sets it apart from the group before it.
 */
export function StatsGroup({ title, control, children }: { title: string; control?: ReactNode; children: ReactNode }) {
  return (
    <div className="tn-stats-group">
      <Section title={title} control={control} rank="group">
        <div className="tn-stats-group-parts">{children}</div>
      </Section>
    </div>
  )
}
