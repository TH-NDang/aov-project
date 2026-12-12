import type { ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiWayUp } from "../components/wiki-way-up"
import "./catalog-heading.css"

interface CatalogHeadingProps {
  title: string
  /** One muted line under the title saying what the page holds. */
  lead?: ReactNode
  /** The section above a nested page, which the head leads up to, as on the hero, mode and patch pages. */
  up?: { label: string; to: string }
  /** One action or status on the right of the title. */
  action?: ReactNode
  /** Keeps the head on the compact layout too, for a page whose header does not name it. */
  compact?: boolean
}

/**
 * The head of a library page: its name, one line about it and at most one action. The header already says which
 * section this is, so only a nested page carries a way up. The compact layout names the page in its header instead,
 * unless `compact` asks for the head there as well.
 */
export function CatalogHeading({ title, lead, up, action, compact = false }: CatalogHeadingProps) {
  if (usePageLayout() === "compact" && !compact) return null
  return (
    <header className="wiki-catalog-heading">
      {up && <WikiWayUp className="wiki-catalog-way-up" {...up} />}
      <div className="wiki-catalog-title">
        <h1>{title}</h1>
        {action}
      </div>
      {lead && <p>{lead}</p>}
    </header>
  )
}
