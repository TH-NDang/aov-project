import { useEffect, useRef, useState, type ReactNode } from "react"
import { useLocaleText } from "@aov/ui/hooks/use-locale-text"
import { SHARE_TARGET_NAMES, SHARE_TARGETS, shareTargetUrl, type ShareTarget } from "@aov/ui/lib/share-targets"
import { Popover, PopoverContent, PopoverTrigger } from "./public-overlay"
import "./share-link.css"

/** A link as the apps that read links show it: what the page's head says of itself. */
export interface SharedLink {
  url: string
  title: string
  description?: string
  image?: string
  /** The site's name, such as "AOV WiKi"; the apps show it, or the host, over the title. */
  site?: string
}

/** One of the links a page offers to share, such as the whole match or the game on screen, under a name of its own. */
export interface SharedChoice {
  name: string
  link: SharedLink
  /** Shown as the panel opens; the first choice where none asks for it. */
  first?: boolean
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

/**
 * The share button of a page and what it opens: the link's preview as a chat app will show it, then the ways to pass
 * it on (the link to copy, the networks of SHARE_TARGETS, and the device's own share sheet where there is one). On a
 * phone it opens as a bottom sheet.
 * The children hold the button, a `ShareLinkTrigger`, so that an app can wrap it in its own tip. The link is read when
 * the panel opens, so a page whose head is still loading shares what it says by then. Where a page has more than one
 * thing to share, `link` gives them as choices, and the panel shows the preview of the one that is chosen.
 */
export function ShareLink({
  link,
  children,
  align = "end",
}: {
  /** The link to share, read when the panel opens; the page on screen by default. */
  link?: () => SharedLink | readonly SharedChoice[]
  children: ReactNode
  align?: "start" | "center" | "end"
}) {
  const text = useLocaleText()
  const [shown, setShown] = useState<SharedLink | readonly SharedChoice[] | null>(null)
  return (
    <Popover open={!!shown} onOpenChange={(open) => setShown(open ? (link ?? pageLink)() : null)}>
      {children}
      <PopoverContent
        className="aov-share"
        drawerTitle={text("Chia sẻ", "Share")}
        align={align}
        sideOffset={8}
        collisionPadding={8}
      >
        {shown && ("url" in shown ? <SharePanel link={shown} /> : <ShareChoices choices={shown} />)}
      </PopoverContent>
    </Popover>
  )
}

/** The button that opens the share panel around it. */
export const ShareLinkTrigger = PopoverTrigger

/** Puts something on the clipboard, and says for a moment how that went. */
export function useCopy(write: () => Promise<void>) {
  const [copied, setCopied] = useState<"done" | "failed" | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    try {
      await write()
      setCopied("done")
    } catch {
      setCopied("failed")
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(null), COPIED_FOR)
  }

  return { copied, copy: () => void copy() }
}

/** Copies a link. */
export const useLinkCopy = (url: string) => useCopy(() => navigator.clipboard.writeText(url))

/** The device's own share sheet; undefined where the browser has none. */
export const deviceShare = (link: Pick<SharedLink, "title" | "url">) =>
  typeof navigator.share === "function"
    ? // A share the reader called off is not a failure.
      () => void navigator.share({ title: link.title, url: link.url }).catch(() => {})
    : undefined

/** What of a page is shared, as a row over the panel of the one that is chosen. */
function ShareChoices({ choices }: { choices: readonly SharedChoice[] }) {
  const text = useLocaleText()
  const [chosen, setChosen] = useState(() =>
    Math.max(
      0,
      choices.findIndex((choice) => choice.first),
    ),
  )
  const choice = choices[chosen]
  if (!choice) return null
  return (
    <>
      {choices.length > 1 && (
        <div className="aov-share-choices" role="group" aria-label={text("Chia sẻ phần nào", "What to share")}>
          {choices.map(({ name }, index) => (
            <button key={name} type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <SharePanel key={choice.link.url} link={choice.link} />
    </>
  )
}

export function SharePanel({ link }: { link: SharedLink }) {
  const text = useLocaleText()
  const { copied, copy } = useLinkCopy(link.url)
  const [pictureFailed, setPictureFailed] = useState(false)
  const share = deviceShare(link)
  const host = URL.parse(link.url)?.host ?? ""

  const copyLabel =
    copied === "done"
      ? text("Đã chép", "Copied")
      : copied === "failed"
        ? text("Không chép được", "Not copied")
        : text("Chép", "Copy")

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
      <div className="aov-share-link">
        <span className="aov-share-url">{link.url.replace(/^https?:\/\//, "")}</span>
        <button type="button" className="aov-share-copy" onClick={copy} aria-live="polite">
          <ShareGlyph name={copied === "done" ? "check" : "copy"} />
          {copyLabel}
        </button>
      </div>
      {/* Round marks with their names, as a phone's own share sheet lays them out. */}
      <ul className="aov-share-targets" aria-label={text("Chia sẻ lên", "Share to")}>
        {SHARE_TARGETS.map((target) => (
          <li key={target}>
            <a
              href={shareTargetUrl(target, link)}
              {...(target === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
            >
              <span className="aov-share-mark">
                <ShareGlyph name={target} />
              </span>
              {SHARE_TARGET_NAMES[target]}
            </a>
          </li>
        ))}
        {share && (
          <li>
            <button type="button" aria-label={text("Ứng dụng khác", "Other apps")} onClick={share}>
              <span className="aov-share-mark">
                <ShareGlyph name="more" />
              </span>
              {text("Khác", "More")}
            </button>
          </li>
        )}
      </ul>
    </div>
  )
}

/** A brand's mark, filled, from the open icon set Simple Icons (CC0), each drawn on a 24-pixel square. */
const brand = (path: string) => <path d={path} fill="currentColor" stroke="none" />

const GLYPHS: Record<ShareTarget | "copy" | "check" | "more", ReactNode> = {
  copy: <path d="M9 9h10v11H9zM6 15H5V4h10v1" />,
  check: <path d="m5 12 5 5 9-10" />,
  // The device's own list of apps: three dots, read as "more" on every system.
  more: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />,
  email: <path d="M3.5 6h17v12h-17zM4 6.5l8 6 8-6" />,
  facebook: brand(
    "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
  ),
  x: brand(
    "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
  ),
  threads: brand(
    "M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z",
  ),
  telegram: brand(
    "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z",
  ),
  whatsapp: brand(
    "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z",
  ),
  reddit: brand(
    "M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z",
  ),
}

/** The mark of a network, or of one of the panel's own actions. */
export function ShareGlyph({ name }: { name: keyof typeof GLYPHS }) {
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
