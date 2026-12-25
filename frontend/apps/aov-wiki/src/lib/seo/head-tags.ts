import { hreflangOf } from "@aov/ui/lib/wiki-routes"
import { LOGO_IMAGE, SITE_NAME, type PageMeta } from "./page-meta.ts"
import { escapeHtml } from "./static-html.ts"

export interface HeadTag {
  tag: "meta" | "link" | "script"
  attrs: Record<string, string>
  /** The content of a script tag: structured data, already safe to place inside the tag. */
  text?: string
}

/**
 * The Wiki is served at the root of the origin, so this file also speaks for the apps beside it: Admin and the
 * identity provider stay out, while Stream stays open. /api/ and /media/ stay open too: Google renders pages with
 * JavaScript and treats a page whose data it may not fetch as empty. Stream writes its own sitemap under /stream/
 * (ADR-062). A build without a public address is not the real site, so nothing of it should be crawled.
 */
export function renderRobots(siteUrl: string | null) {
  return siteUrl
    ? `User-agent: *\nAllow: /\nDisallow: /auth/\nDisallow: /admin/\nDisallow: /idp/\n\nSitemap: ${siteUrl}/sitemap.xml\nSitemap: ${siteUrl}/stream/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n"
}

/** Media may be stored with a CDN URL or a same-origin path; previews always need an absolute one. */
export function absoluteUrl(url: string, siteUrl: string | null) {
  try {
    return new URL(url, siteUrl ?? undefined).href
  } catch {
    return null
  }
}

function property(name: string, content: string): HeadTag {
  return { tag: "meta", attrs: { property: name, content } }
}

function named(name: string, content: string): HeadTag {
  return { tag: "meta", attrs: { name, content } }
}

/**
 * Schema.org data for search results: the site and its publisher on the home page, the breadcrumb trail on every page
 * below it, the other names of what a page is about, and the date of an article that has one. Nothing for a page that
 * must not be indexed.
 */
export function structuredData(meta: PageMeta, siteUrl: string | null) {
  if (!siteUrl || meta.noindex) return null
  const canonical = `${siteUrl}${meta.path}`
  const organization = { "@id": `${siteUrl}/#organization` }
  const publisher = {
    "@type": "Organization",
    ...organization,
    name: SITE_NAME,
    url: `${siteUrl}/`,
    logo: absoluteUrl(LOGO_IMAGE, siteUrl),
  }
  const graph: Record<string, unknown>[] = []
  if (meta.home)
    graph.push(
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        url: canonical,
        description: meta.description,
        inLanguage: meta.locale,
        publisher: organization,
      },
      {
        "@type": "Organization",
        ...organization,
        name: SITE_NAME,
        url: canonical,
        logo: absoluteUrl(LOGO_IMAGE, siteUrl),
      },
    )
  if (meta.breadcrumbs && meta.breadcrumbs.length > 1)
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: meta.breadcrumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: `${siteUrl}${crumb.path}`,
      })),
    })
  if (meta.about)
    graph.push({
      "@type": "WebPage",
      "@id": canonical,
      url: canonical,
      name: meta.heading,
      inLanguage: meta.locale,
      about: { "@type": "Thing", name: meta.about.name, alternateName: meta.about.alternateNames },
    })
  if (meta.type === "article" && meta.published) {
    const image = meta.image && absoluteUrl(meta.image.url, siteUrl)
    graph.push({
      "@type": "Article",
      headline: meta.heading,
      description: meta.description,
      datePublished: meta.published,
      inLanguage: meta.locale,
      mainEntityOfPage: canonical,
      ...(image ? { image } : {}),
      // Named in full: an article read on its own must say who wrote and published it, not only point elsewhere.
      author: publisher,
      publisher,
    })
  }
  if (!graph.length) return null
  // "<" never appears raw, so published text cannot close the script tag.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")
}

/**
 * The page in each indexed language, the page itself included, and the Vietnamese one for readers of any other language
 * (ADR-039). Only a static page lists them: it knows every language's page.
 */
function alternateTags(meta: PageMeta, siteUrl: string): HeadTag[] {
  if (!meta.alternates?.length) return []
  const link = (lang: string, path: string): HeadTag => ({
    tag: "link",
    attrs: { rel: "alternate", hreflang: lang, href: `${siteUrl}${path}` },
  })
  const fallback = meta.alternates.find((alternate) => alternate.locale === "vi-VN") ?? meta.alternates[0]
  return [
    ...meta.alternates.map((alternate) => link(hreflangOf(alternate.locale), alternate.path)),
    link("x-default", fallback.path),
  ]
}

/** One list for the static pages and for the browser, so the two cannot describe a page differently. */
export function headTags(meta: PageMeta, siteUrl: string | null): HeadTag[] {
  // The app shell stands for many addresses, so it names none: a preview takes the address that was shared.
  const canonical = siteUrl && meta.path ? `${siteUrl}${meta.path}` : null
  // Without a public address nothing here could be canonical, so such a build must never be indexed.
  const hidden = meta.noindex || !siteUrl
  const tags: HeadTag[] = [
    named("description", meta.description),
    property("og:site_name", SITE_NAME),
    property("og:type", meta.type ?? "website"),
    property("og:title", meta.heading),
    property("og:description", meta.description),
    property("og:locale", meta.locale.replace("-", "_")),
    named("twitter:title", meta.heading),
    named("twitter:description", meta.description),
  ]
  if (hidden) tags.push(named("robots", "noindex"))
  if (canonical && !meta.noindex) tags.push({ tag: "link", attrs: { rel: "canonical", href: canonical } })
  if (siteUrl && !hidden) tags.push(...alternateTags(meta, siteUrl))
  if (canonical) tags.push(property("og:url", canonical))
  // A preview shows the card drawn for it where there is one, else the page's own picture.
  const shown = meta.card ?? meta.image
  const preview = shown && absoluteUrl(shown.url, siteUrl)
  if (preview) {
    tags.push(property("og:image", preview), named("twitter:image", preview))
    if (shown.alt) tags.push(property("og:image:alt", shown.alt), named("twitter:image:alt", shown.alt))
    if (shown.width) tags.push(property("og:image:width", String(shown.width)))
    if (shown.height) tags.push(property("og:image:height", String(shown.height)))
    if (shown.type) tags.push(property("og:image:type", shown.type))
  }
  // Large cards crop to a wide image, which suits hero artwork but not icons or the square logo.
  const { width = 0, height = 0 } = shown ?? {}
  tags.push(named("twitter:card", preview && width >= 600 && width > height ? "summary_large_image" : "summary"))
  const data = structuredData(meta, siteUrl)
  if (data) tags.push({ tag: "script", attrs: { type: "application/ld+json" }, text: data })
  return tags
}

/** The tags of a page as HTML for a static file; `data-seo` lets the app replace them once it describes the page. */
export function renderHeadTags(meta: PageMeta, siteUrl: string | null) {
  return headTags(meta, siteUrl)
    .map(({ tag, attrs, text }) => {
      const attributes = Object.entries(attrs)
        .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
        .join(" ")
      // structuredData has already made the text safe inside a script tag.
      return text === undefined
        ? `<${tag} data-seo ${attributes} />`
        : `<${tag} data-seo ${attributes}>${text}</${tag}>`
    })
    .join("\n    ")
}

/**
 * Replaces the previous page's tags, including those written into a static page before the app started. The static
 * page's language links stay while the reader is on that page and it is indexed: only the static page knows them.
 */
export function applyPageHead(
  document: Document,
  meta: PageMeta,
  siteUrl: string | null,
  { keepAlternates = false }: { keepAlternates?: boolean } = {},
) {
  document.title = meta.title
  for (const element of document.head.querySelectorAll("[data-seo]")) {
    const keep =
      keepAlternates && !meta.noindex && element.getAttribute("rel") === "alternate" && element.hasAttribute("hreflang")
    if (!keep) element.remove()
  }
  for (const { tag, attrs, text } of headTags(meta, siteUrl)) {
    const element = document.createElement(tag)
    element.setAttribute("data-seo", "")
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value)
    if (text) element.textContent = text
    document.head.append(element)
  }
}
