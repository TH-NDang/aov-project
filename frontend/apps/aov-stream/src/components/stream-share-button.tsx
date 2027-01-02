import { ShareLink, ShareLinkTrigger, type SharedChoice, type SharedLink } from "@aov/ui/components/share-link"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./stream-share-button.css"

/** The address of a Stream page as it is passed on: the site, the app's base path, then the page's own path. */
export const streamLink = (path: string) =>
  `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`

/**
 * The share button of a page, or of one thing on it: it opens the shared panel (ADR-067) with the link's preview, as
 * the page's head says it, and the ways to pass it on. Round with a tip by default; `worded` says "Share" beside the
 * icon where a row of worded buttons holds it.
 */
export function StreamShareButton({
  link,
  className = "hub-icon-button hub-share",
  worded = false,
  size = worded ? 16 : 18,
  label: named,
}: {
  /** The link to share, or the choices of them, read when the panel opens; the page on screen by default. */
  link?: () => SharedLink | readonly SharedChoice[]
  className?: string
  worded?: boolean
  size?: number
  /** What is shared, where that is not the page: "Share the fight". */
  label?: string
}) {
  const { text } = useStreamLocale()
  const label = named ?? text("Chia sẻ", "Share")
  return (
    <ShareLink link={link}>
      <Tip label={label} side="bottom" disabled={worded}>
        <ShareLinkTrigger
          className={className}
          aria-label={worded ? undefined : label}
          data-words={worded || undefined}
        >
          <StreamIcon name="share" size={size} />
          {worded && <span>{label}</span>}
        </ShareLinkTrigger>
      </Tip>
    </ShareLink>
  )
}
