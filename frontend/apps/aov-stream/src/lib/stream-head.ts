// Imports only the site's name and words, so the app, the static pages and their tests all describe a page with this one file
// (ADR-062).
import { PRODUCT_ABOUT, productName } from "@aov/ui/lib/product-names"

/** One step of the trail from home to a page. */
export interface StreamCrumb {
  name: string
  /** The router path, without the app's base path. */
  path: string
}

/** What a Stream page says about itself to search engines and link previews, in the reader's language. */
export interface StreamPageMeta {
  title: string
  /** The page's own name: the heading of its static page and the last step of its trail. */
  heading?: string
  description?: string
  /** The router path of the page, without the app's base path. */
  path: string
  /**
   * The router path and query of a link into the page that says more than the page, such as one player's build of a game.
   * Previews name it; search engines keep the page's own.
   */
  sharedPath?: string
  /** A page about the signed-in reader, or one that does not exist: it must not be indexed. */
  noindex?: boolean
  /** The trail from home to the page, home first; a trail of one step says nothing. */
  breadcrumbs?: readonly StreamCrumb[]
  /** What the page is about, as schema.org describes it, such as a SportsTeam; it gets the page's address. */
  about?: Readonly<Record<string, unknown>> | null
  /** The page's own picture, such as a team's logo; without one a link preview shows the site's wide card. */
  image?: StreamPicture | null
  /** The home page also describes the site itself. */
  home?: boolean
  /** A post is an article: previews and search engines read when it was published. */
  type?: "website" | "article"
  /** When an article was published, as the API writes it. */
  published?: string | null
}

/**
 * A picture for link previews. A relative address is read from Stream's own address, so a file of the app is written
 * as `og-default.jpg` and a path such as `/media/a.png` stays on the site's origin.
 */
export interface StreamPicture {
  url: string
  /**
   * About 1.91:1, such as a tournament's key art: it fills a large card. Anything else, such as a logo or a photo, is
   * shown as a small square beside the text, since a large card would crop it.
   */
  wide?: boolean
  width?: number
  height?: number
  alt?: string
}

export interface StreamHeadInput extends StreamPageMeta {
  /** BCP 47, such as vi-VN. */
  locale: string
}

export interface StreamHeadTag {
  tag: "meta" | "link" | "script"
  attrs: Record<string, string>
  /** The text of a script tag, already safe inside one. */
  text?: string
}

export const STREAM_SITE_NAME = productName("stream")

/** What the site says about itself, in Vietnamese and English: home and the app shell both use it. */
export const STREAM_SITE_TEXT = {
  title: [`${STREAM_SITE_NAME} — Giải đấu Liên Quân Mobile`, `${STREAM_SITE_NAME} — Arena of Valor esports`],
  description: [
    "Bài viết và video mới về Liên Quân Mobile từ các kênh chính thức, nhà sáng tạo và cộng đồng.",
    "New posts and videos about Arena of Valor from the official channels, creators and the community.",
  ],
} as const satisfies Record<string, readonly [string, string]>

/**
 * The site's own cards, Vietnamese then English, which the build draws from the name and the owl of the top bar
 * (scripts/site-cards.mts), so a new name or logo needs no new picture.
 */
export const STREAM_SITE_CARDS = ["og-default.jpg", "og-default-en.jpg"] as const

const inEnglish = (locale: string) => locale.startsWith("en")

/**
 * The wide card of every page without a picture of its own. Link previews crop to about 1.91:1, and Facebook drops
 * pictures under 200 pixels, so a page always has one it can show.
 */
export const STREAM_DEFAULT_IMAGE = {
  url: STREAM_SITE_CARDS[0],
  wide: true,
  width: 1200,
  height: 630,
} as const satisfies StreamPicture

/** The card in the reader's language, with its words, which a screen reader gives for the picture. */
const siteCard = (locale: string): StreamPicture => ({
  ...STREAM_DEFAULT_IMAGE,
  url: STREAM_SITE_CARDS[inEnglish(locale) ? 1 : 0],
  alt: `${STREAM_SITE_NAME} — ${PRODUCT_ABOUT.stream[inEnglish(locale) ? 1 : 0]}`,
})

/** The public origin Stream is served from, read from the Wiki address the build knows; null outside a real site. */
export function streamOrigin(wikiUrl: string | null | undefined) {
  if (!wikiUrl?.trim()) return null
  try {
    const url = new URL(wikiUrl.trim())
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null
  } catch {
    return null
  }
}

/** Stream's own public address, its base path included and without a closing slash: https://athahub.com/stream. */
export function streamSiteUrl(origin: string | null, basePath: string) {
  return origin ? `${origin}${basePath.replace(/\/+$/, "")}` : null
}

/** The address of a page as the reverse proxy serves it: home ends with a slash. */
export function streamPageUrl(siteUrl: string | null, path: string) {
  return siteUrl ? `${siteUrl}${path === "/" || !path ? "/" : path}` : null
}

/** The address of a page as the reverse proxy serves it: Stream lives under its base path, home with a slash. */
export function streamCanonical(origin: string | null, basePath: string, path: string) {
  return streamPageUrl(streamSiteUrl(origin, basePath), path)
}

/**
 * A picture's address as a link preview needs it: absolute, http(s) only. A relative one is read from Stream's own
 * address, so `og-default.jpg` is a file of the app and `/media/a.png` a path of the origin.
 */
export function streamImageUrl(url: string | null | undefined, siteUrl: string | null) {
  if (!url?.trim()) return null
  try {
    const absolute = new URL(url.trim(), siteUrl ? `${siteUrl}/` : undefined)
    return absolute.protocol === "https:" || absolute.protocol === "http:" ? absolute.href : null
  } catch {
    return null
  }
}

/**
 * Schema.org data for search results: the site on the home page, the trail on every page below it, and the team,
 * player or tournament the page is about. Nothing for a page that must not be indexed.
 */
export function streamStructuredData(page: StreamHeadInput, siteUrl: string | null) {
  const canonical = streamPageUrl(siteUrl, page.path)
  if (!canonical || page.noindex) return null
  const graph: Record<string, unknown>[] = []
  if (page.home)
    graph.push({
      "@type": "WebSite",
      name: STREAM_SITE_NAME,
      url: canonical,
      description: page.description,
      inLanguage: page.locale,
    })
  if (page.breadcrumbs && page.breadcrumbs.length > 1)
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: page.breadcrumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: streamPageUrl(siteUrl, crumb.path),
      })),
    })
  if (page.about) {
    const image = streamImageUrl(page.image?.url, siteUrl)
    graph.push({ ...page.about, url: canonical, ...(image ? { image } : {}) })
  }
  if (!graph.length) return null
  // "<" never appears raw, so published text cannot close the script tag.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")
}

/**
 * The pictures a link preview may show for a page, the one to show first. A logo or a photo may be under the 200
 * pixels Facebook asks for, and its size is not known here, so the site's wide card follows it for a reader that skips
 * it; a page without a picture of its own has only that card.
 */
function previewImages(page: StreamHeadInput, siteUrl: string | null): StreamPicture[] {
  const own = page.image && streamImageUrl(page.image.url, siteUrl)
  const site = siteCard(page.locale)
  const fallback = streamImageUrl(site.url, siteUrl)
  const card = fallback ? [{ ...site, url: fallback }] : []
  if (!own) return card
  return [{ ...page.image!, url: own }, ...(page.image!.wide ? [] : card)]
}

/**
 * One list for the static pages and for the browser, so the two cannot describe a page differently. Without a public
 * address nothing can be canonical, so such a build is never indexed, as in the Wiki (ADR-022). A page kept out of
 * search results still gets its preview card: a link to it can be shared all the same.
 */
export function streamHeadTags(page: StreamHeadInput, siteUrl: string | null): StreamHeadTag[] {
  const meta = (key: "name" | "property", name: string, content: string): StreamHeadTag => ({
    tag: "meta",
    attrs: { [key]: name, content },
  })
  const canonical = streamPageUrl(siteUrl, page.path)
  const tags: StreamHeadTag[] = [
    meta("property", "og:site_name", STREAM_SITE_NAME),
    meta("property", "og:type", page.type ?? "website"),
    meta("property", "og:title", page.title),
    meta("property", "og:locale", page.locale.replace("-", "_")),
  ]
  if (page.description)
    tags.push(meta("name", "description", page.description), meta("property", "og:description", page.description))
  const images = previewImages(page, siteUrl)
  // Each picture's size and words follow its own og:image, as Open Graph reads an array.
  for (const image of images) {
    tags.push(meta("property", "og:image", image.url))
    if (image.width && image.height)
      tags.push(
        meta("property", "og:image:width", String(image.width)),
        meta("property", "og:image:height", String(image.height)),
      )
    if (image.alt) tags.push(meta("property", "og:image:alt", image.alt))
  }
  // A large card crops to a wide picture, which suits key art but would cut a logo's edges off.
  tags.push(meta("name", "twitter:card", images[0]?.wide ? "summary_large_image" : "summary"))
  if (page.type === "article" && page.published) tags.push(meta("property", "article:published_time", page.published))
  if (page.noindex || !canonical) {
    tags.push(meta("name", "robots", "noindex"))
    return tags
  }
  const address = (page.sharedPath && streamPageUrl(siteUrl, page.sharedPath)) || canonical
  tags.push({ tag: "link", attrs: { rel: "canonical", href: canonical } }, meta("property", "og:url", address))
  const data = streamStructuredData(page, siteUrl)
  if (data) tags.push({ tag: "script", attrs: { type: "application/ld+json" }, text: data })
  return tags
}

const escapeAttribute = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

/**
 * The tags of a page as HTML for a static file. They carry `data-static-head`: the app takes them away once its own
 * head describes the page.
 */
export function streamHeadHtml(page: StreamHeadInput, siteUrl: string | null) {
  return streamHeadTags(page, siteUrl)
    .map(({ tag, attrs, text }) => {
      const attributes = Object.entries(attrs)
        .map(([name, value]) => `${name}="${escapeAttribute(value)}"`)
        .join(" ")
      // streamStructuredData has already made the text safe inside a script tag.
      return text === undefined
        ? `<${tag} data-static-head ${attributes} />`
        : `<${tag} data-static-head ${attributes}>${text}</${tag}>`
    })
    .join("\n    ")
}

/**
 * The app shell, served for every address without a static page of its own: the site's words and wide card, so a
 * shared link still shows what it leads to, and never indexed.
 */
export function streamShellHead(siteUrl: string | null) {
  const [title, description] = [STREAM_SITE_TEXT.title[0], STREAM_SITE_TEXT.description[0]]
  return streamHeadHtml({ title, description, path: "/", noindex: true, locale: "vi-VN" }, siteUrl)
}

/** A description taken from running text: its first words, about 160 characters, ending on a whole word. */
export function pageSummary(text: string | null | undefined, limit = 160) {
  const words = (text ?? "").replace(/\s+/g, " ").trim()
  if (words.length <= limit) return words || undefined
  const cut = words.slice(0, limit - 1)
  const space = cut.lastIndexOf(" ")
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, "")}…`
}
