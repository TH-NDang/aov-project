import type { ReactNode } from "react"
import type { SharedLink } from "@aov/ui/components/share-link"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiShareButton } from "../components/wiki-share-button"
import { WikiWayUp } from "../components/wiki-way-up"
import "./catalog-heading.css"

interface CatalogHeadingProps {
  title: string
  /** How many entries the page holds, in quiet figures after the title; left out while they load. */
  count?: ReactNode
  /** One muted line under the title saying what the page holds. */
  lead?: ReactNode
  /** The section above a nested page, which the head leads up to, as on the hero, mode and patch pages. */
  up?: { label: string; to: string }
  /** A short row of choices that narrows the list, right after the title. */
  tools?: ReactNode
  /** Actions or a status at the end of the title's line, such as the data version. */
  action?: ReactNode
  /** Keeps the head on the compact layout too, for a page whose header does not name it. */
  compact?: boolean
  /** False on a page about one entry of the list, whose own name is the page's h1. */
  titleIsHeading?: boolean
  /** The share button at the end of the line; false where the page shares from its own tools. */
  share?: boolean
  /** What the button shares, when not the page as it is on screen. */
  shareLink?: () => SharedLink
}

/**
 * The head of a library page: one line with its name, how many entries it holds, the choices that narrow them and its
 * actions, so the list itself starts right under it (owner, 22/12/2026: no banner over a list; art belongs in the
 * content). The header already says which section this is, so only a nested page carries a way up. The compact layout
 * names the page in its header instead, unless `compact` asks for the head there as well. The share button ends the
 * line, beside the page's name, since the header no longer carries it.
 */
export function CatalogHeading({
  title,
  count,
  lead,
  up,
  tools,
  action,
  compact = false,
  titleIsHeading = true,
  share = true,
  shareLink,
}: CatalogHeadingProps) {
  if (usePageLayout() === "compact" && !compact) return null
  const Title = titleIsHeading ? "h1" : "p"
  return (
    <header className="wiki-catalog-heading">
      {up && <WikiWayUp className="wiki-catalog-way-up" {...up} />}
      <div className="wiki-catalog-title">
        <div className="wiki-catalog-name">
          <Title>{title}</Title>
          {count !== undefined && count !== null && <small>{count}</small>}
        </div>
        {tools && <div className="wiki-catalog-tools">{tools}</div>}
        {(action || share) && (
          <div className="wiki-catalog-action">
            {action}
            {share && <WikiShareButton worded link={shareLink} />}
          </div>
        )}
      </div>
      {lead && <p>{lead}</p>}
    </header>
  )
}
