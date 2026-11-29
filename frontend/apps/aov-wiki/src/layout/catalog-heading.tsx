import type { ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiBreadcrumb, type BreadcrumbStep } from "../components/wiki-breadcrumb"
import "./catalog-heading.css"

interface CatalogHeadingProps {
  title: string
  /** One muted line under the title saying what the page holds. */
  lead?: ReactNode
  /** Where a nested page sits, from the home page to the page itself, as on the hero, mode and map pages. */
  trail?: BreadcrumbStep[]
  /** One action or status on the right of the title. */
  action?: ReactNode
  /** Keeps the head on the compact layout too, for a page whose header does not name it. */
  compact?: boolean
}

/**
 * The head of a library page: its name, one line about it and at most one action. The header already says which
 * section this is, so only a nested page carries a breadcrumb. The compact layout names the page in its header instead,
 * unless `compact` asks for the head there as well.
 */
export function CatalogHeading({ title, lead, trail, action, compact = false }: CatalogHeadingProps) {
  if (usePageLayout() === "compact" && !compact) return null
  return (
    <header className="wiki-catalog-heading">
      {trail && <WikiBreadcrumb className="wiki-catalog-trail" steps={trail} />}
      <div className="wiki-catalog-title">
        <h1>{title}</h1>
        {action}
      </div>
      {lead && <p>{lead}</p>}
    </header>
  )
}
