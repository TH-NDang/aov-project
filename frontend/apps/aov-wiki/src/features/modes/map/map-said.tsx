import type { ReactNode } from "react"
import "./map-said.css"

/**
 * The one sentence under the line of the match: what the reader should know by now, with what it is about before it and
 * one thing to do after it.
 */
export function MapSaid({
  lead,
  action,
  children,
}: {
  lead?: string
  action?: { name: string; onPress: () => void; expanded?: boolean } | null
  children: ReactNode
}) {
  return (
    <div className="wiki-map-said" data-quiet={(!lead && !action) || undefined} aria-live="polite">
      {lead && <strong>{lead}</strong>}
      <p>{children}</p>
      {action && (
        <button type="button" aria-expanded={action.expanded} onClick={action.onPress}>
          {action.name}
        </button>
      )}
    </div>
  )
}
