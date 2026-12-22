import { ShareLink, ShareLinkTrigger, type SharedLink } from "@aov/ui/components/share-link"
import { useWikiText } from "../context/wiki-context"
import { WikiIcon } from "./wiki-icon"
import { WikiTip } from "./wiki-tip"
import "./wiki-share-button.css"

/**
 * The Wiki's share button: it opens the shared panel with the link's preview, read from the page's head, which the
 * static page and the share service write alike. The wide header draws it round, as the account button beside it;
 * elsewhere the row it sits in gives its look through `className`, and `worded` shows its word beside the mark.
 */
export function WikiShareButton({
  link,
  className = "wiki-share-header",
  worded = false,
  size = 18,
  disabled,
}: {
  /** What to share, when not the page as it is on screen. */
  link?: () => SharedLink
  className?: string
  worded?: boolean
  size?: number
  disabled?: boolean
}) {
  const text = useWikiText()
  const label = text("Chia sẻ", "Share")
  return (
    <ShareLink link={link}>
      <WikiTip title={label} side="bottom" disabled={worded}>
        <ShareLinkTrigger className={className} aria-label={worded ? undefined : label} disabled={disabled}>
          <WikiIcon name="share" size={size} />
          {worded && <span>{label}</span>}
        </ShareLinkTrigger>
      </WikiTip>
    </ShareLink>
  )
}
