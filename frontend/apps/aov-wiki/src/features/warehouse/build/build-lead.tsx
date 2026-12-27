import type { ReactNode } from "react"
import "./build-lead.css"

/** The first line of the board: the hero the build is for at one end, what is done with the whole build at the other. */
export function BuildLead({ children }: { children: ReactNode }) {
  return <div className="wiki-build-lead">{children}</div>
}
