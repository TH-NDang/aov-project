// Imports only the site's name, so the app, the static pages and their tests all describe a page with this one file
// (ADR-062).
import { productName } from "@aov/ui/lib/product-names"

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
  /** A page about the signed-in reader, or one that does not exist: it must not be indexed. */
  noindex?: boolean
  /** The trail from home to the page, home first; a trail of one step says nothing. */
  breadcrumbs?: readonly StreamCrumb[]
  /** What the page is about, as schema.org describes it, such as a SportsTeam; it gets the page's address. */
  about?: Readonly<Record<string, unknown>> | null
  /** The page's own picture, such as a team's logo; relative addresses are on the site's origin. */
  image?: string | null
  /** The home page also describes the site itself. */
  home?: boolean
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

/** A picture's address as a link preview needs it: absolute, http(s) only. */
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
    const image = streamImageUrl(page.image, siteUrl)
    graph.push({ ...page.about, url: canonical, ...(image ? { image } : {}) })
  }
  if (!graph.length) return null
  // "<" never appears raw, so published text cannot close the script tag.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")
}

/**
 * One list for the static pages and for the browser, so the two cannot describe a page differently. Without a public
 * address nothing can be canonical, so such a build is never indexed, as in the Wiki (ADR-022).
 */
export function streamHeadTags(page: StreamHeadInput, siteUrl: string | null): StreamHeadTag[] {
  const meta = (key: "name" | "property", name: string, content: string): StreamHeadTag => ({
    tag: "meta",
    attrs: { [key]: name, content },
  })
  const canonical = streamPageUrl(siteUrl, page.path)
  const tags: StreamHeadTag[] = [
    meta("property", "og:site_name", STREAM_SITE_NAME),
    meta("property", "og:type", "website"),
    meta("property", "og:title", page.title),
    meta("property", "og:locale", page.locale.replace("-", "_")),
  ]
  if (page.description)
    tags.push(meta("name", "description", page.description), meta("property", "og:description", page.description))
  if (page.noindex || !canonical) {
    tags.push(meta("name", "robots", "noindex"))
    return tags
  }
  tags.push({ tag: "link", attrs: { rel: "canonical", href: canonical } }, meta("property", "og:url", canonical))
  const image = streamImageUrl(page.image, siteUrl)
  if (image) tags.push(meta("property", "og:image", image))
  tags.push(meta("name", "twitter:card", "summary"))
  const data = streamStructuredData(page, siteUrl)
  if (data) tags.push({ tag: "script", attrs: { type: "application/ld+json" }, text: data })
  return tags
}

/** A description taken from running text: its first words, about 160 characters, ending on a whole word. */
export function pageSummary(text: string | null | undefined, limit = 160) {
  const words = (text ?? "").replace(/\s+/g, " ").trim()
  if (words.length <= limit) return words || undefined
  const cut = words.slice(0, limit - 1)
  const space = cut.lastIndexOf(" ")
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, "")}…`
}
