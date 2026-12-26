import { ShareLink, ShareLinkTrigger, type SharedLink } from "@aov/ui/components/share-link"
import { useWikiText } from "../context/wiki-context"
import { WikiIcon } from "./wiki-icon"
import { WikiTip } from "./wiki-tip"
import "./wiki-share-button.css"

/**
 * The Wiki's share button: it opens the shared panel with the link's preview, read from the page's head, which the
 * static page and the share service write alike. It stands beside the name of what it shares, on the title line of a
 * page, not in the header (owner, 23/12/2026). By default it is a quiet pill with one grey line; a row with its own
 * buttons gives its look through `className`, and `worded` shows its word beside the mark.
 */
export function WikiShareButton({
  link,
  className = "wiki-share-pill",
  worded = false,
  words,
  size = 18,
  disabled,
}: {
  /** What to share, when not the page as it is on screen. */
  link?: () => SharedLink
  className?: string
  worded?: boolean
  /** The word beside the mark, when it is not the page as a whole that is shared. */
  words?: string
  size?: number
  disabled?: boolean
}) {
  const text = useWikiText()
  const label = words ?? text("Chia sẻ", "Share")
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
