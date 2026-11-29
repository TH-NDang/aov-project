import { useEffect, useEffectEvent } from "react"
import { useWikiAddress } from "../../context/wiki-address"
import { prerenderedInternalPath } from "../prerendered-page"
import { applyPageHead } from "./head-tags"
import { localizedPageMeta } from "./localized-meta"
import type { PageMeta } from "./page-meta"
import { parseSiteUrl } from "./site-url"

const SITE_URL = parseSiteUrl(import.meta.env.VITE_WIKI_URL)

/**
 * Describes the current page in the document head. Pass null while the data is loading: a static page already
 * carries the right tags, and during client navigation the previous ones are replaced once the data arrives. The meta
 * names the internal path; the head gets the page's address in its language (ADR-039).
 */
export function usePageHead(meta: PageMeta | null) {
  const { lookup } = useWikiAddress()
  const localized = meta && localizedPageMeta(meta, lookup)
  // The serialized value decides: callers build a new object on every render.
  const key = localized && JSON.stringify(localized)
  const apply = useEffectEvent(() => {
    if (!localized) return
    // The static page served for this address listed its languages; no other page does.
    const keepAlternates = prerenderedInternalPath(window.location.pathname) === meta?.path
    applyPageHead(document, localized, SITE_URL, { keepAlternates })
  })
  useEffect(() => {
    apply()
  }, [key])
}
