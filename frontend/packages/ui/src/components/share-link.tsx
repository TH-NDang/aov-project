import { useEffect, useRef, useState, type ReactNode } from "react"
import { useLocaleText } from "@aov/ui/hooks/use-locale-text"
import { Popover, PopoverContent, PopoverTrigger } from "./public-overlay"
import "./share-link.css"

/** A link as the apps that read links show it: what the page's head says of itself. */
export interface SharedLink {
  url: string
  title: string
  description?: string
  image?: string
  /** The site's name, such as "AthaHub Wiki"; the apps show it, or the host, over the title. */
  site?: string
}

/** How long the copy button says the link was copied. */
const COPIED_FOR = 1800

const metaOf = (selector: string) =>
  document.head.querySelector<HTMLMetaElement>(`meta[${selector}]`)?.content.trim() || undefined

/**
 * What a page says of itself, read from its head as the apps that read links read it. The address is the one on
 * screen unless `url` names another: the head's own `og:url` leaves out a list's filters and a build's pieces.
 */
export function pageLink(url = window.location.href): SharedLink {
  return {
    url,
    title: metaOf('property="og:title"') ?? document.title,
    description: metaOf('property="og:description"') ?? metaOf('name="description"'),
    image: metaOf('property="og:image"'),
    site: metaOf('property="og:site_name"'),
  }
}

/** Where a link goes to be posted on Facebook; the dialog reads the page's preview itself. */
export const facebookShareUrl = (url: string) =>
  `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`

/**
 * The share button of a page and what it opens: the link's preview as a chat app will show it, then the ways to pass
 * it on (copy, Facebook, and the phone's own share sheet where there is one). On a phone it opens as a bottom sheet.
 * The children hold the button, a `ShareLinkTrigger`, so that an app can wrap it in its own tip. The link is read when
 * the panel opens, so a page whose head is still loading shares what it says by then.
 */
export function ShareLink({
  link,
  children,
  align = "end",
}: {
  /** The link to share, read when the panel opens; the page on screen by default. */
  link?: () => SharedLink
  children: ReactNode
  align?: "start" | "center" | "end"
}) {
  const text = useLocaleText()
  const [shown, setShown] = useState<SharedLink | null>(null)
  return (
    <Popover open={!!shown} onOpenChange={(open) => setShown(open ? (link ?? pageLink)() : null)}>
      {children}
      <PopoverContent className="aov-share" drawerTitle={text("Chia sẻ", "Share")} align={align} sideOffset={8}>
        {shown && <SharePanel link={shown} />}
      </PopoverContent>
    </Popover>
  )
}

/** The button that opens the share panel around it. */
export const ShareLinkTrigger = PopoverTrigger

export function SharePanel({ link }: { link: SharedLink }) {
  const text = useLocaleText()
  const [copied, setCopied] = useState<"done" | "failed" | null>(null)
  const [pictureFailed, setPictureFailed] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const canShare = typeof navigator.share === "function"
  const host = URL.parse(link.url)?.host ?? ""

  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied("done")
    } catch {
      setCopied("failed")
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(null), COPIED_FOR)
  }

  const copyLabel =
    copied === "done"
      ? text("Đã chép liên kết", "Link copied")
      : copied === "failed"
        ? text("Không chép được", "Could not copy")
        : text("Chép liên kết", "Copy link")

  return (
    <div className="aov-share-panel">
      {/* The card a chat app draws for the link, from the same head it reads. */}
      <figure className="aov-share-preview" aria-label={text("Xem trước", "Preview")}>
        {link.image && !pictureFailed && (
          <img src={link.image} alt="" width={1200} height={630} onError={() => setPictureFailed(true)} />
        )}
        <figcaption>
          <span className="aov-share-host">{link.site ?? host}</span>
          <strong>{link.title}</strong>
          {link.description && <span className="aov-share-description">{link.description}</span>}
        </figcaption>
      </figure>
      <p className="aov-share-url" title={link.url}>
        {link.url.replace(/^https?:\/\//, "")}
      </p>
      <div className="aov-share-actions">
        <button type="button" className="aov-share-main" onClick={() => void copy()} aria-live="polite">
          <ShareGlyph name={copied === "done" ? "check" : "copy"} />
          {copyLabel}
        </button>
        <a href={facebookShareUrl(link.url)} target="_blank" rel="noopener noreferrer">
          <ShareGlyph name="facebook" />
          Facebook
        </a>
        {canShare && (
          <button
            type="button"
            // A share the reader called off is not a failure.
            onClick={() => void navigator.share({ title: link.title, url: link.url }).catch(() => {})}
          >
            <ShareGlyph name="more" />
            {text("Ứng dụng khác", "Other apps")}
          </button>
        )}
      </div>
    </div>
  )
}

const GLYPHS = {
  copy: <path d="M9 9h10v11H9zM6 15H5V4h10v1" />,
  check: <path d="m5 12 5 5 9-10" />,
  // The device's own list of apps: three dots, read as "more" on every system.
  more: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />,
  facebook: (
    <path
      d="M14 8.5V6.8c0-.8.5-1 1-1h2V2.5h-2.8C11.1 2.5 10 4.6 10 6.6v1.9H7.5V12H10v9.5h4V12h2.7l.4-3.5Z"
      fill="currentColor"
      stroke="none"
    />
  ),
} as const

function ShareGlyph({ name }: { name: keyof typeof GLYPHS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {GLYPHS[name]}
    </svg>
  )
}
