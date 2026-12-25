import { createElement, useEffect } from "react"
import { useLocation } from "react-router"
import { streamHeadTags, streamOrigin, streamSiteUrl, type StreamPageMeta } from "../lib/stream-head"
import { streamLanguageTag, useStreamLocale } from "./stream-locale"

const SITE_URL = streamSiteUrl(streamOrigin(import.meta.env.VITE_WIKI_URL), import.meta.env.BASE_URL)

/**
 * The page's title, description, canonical address, preview tags and structured data. React places the tags in the
 * document head; the structured data stays where it is rendered, which search engines read as well. The tags a static
 * page or index.html wrote for readers that run no scripts leave once a page describes itself. A page built by
 * src/lib/seo/page-meta.ts reads the same here as in its static page (ADR-062); `path` defaults to the address shown.
 */
export function StreamHead({ path, noindex = false, ...page }: Omit<StreamPageMeta, "path"> & { path?: string }) {
  const { pathname } = useLocation()
  const { locale } = useStreamLocale()
  useEffect(() => {
    for (const element of document.head.querySelectorAll("[data-static-head]")) element.remove()
  }, [])
  const tags = streamHeadTags({ ...page, path: path ?? pathname, noindex, locale: streamLanguageTag(locale) }, SITE_URL)
  return (
    <>
      <title>{page.title}</title>
      {tags.map(({ tag, attrs, text }, index) =>
        text === undefined ? (
          // A page may list two pictures, so a tag's name alone does not tell it apart.
          createElement(tag, { key: `${attrs.rel ?? attrs.name ?? attrs.property}-${index}`, ...attrs })
        ) : (
          // A data block, which the browser never runs; the text is already safe inside a script tag.
          <script key="structured-data" {...attrs} dangerouslySetInnerHTML={{ __html: text }} />
        ),
      )}
    </>
  )
}
