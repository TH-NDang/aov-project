import {
  addressLocale,
  isWikiLocale,
  localizeWikiPath,
  wikiPathSubject,
  DEFAULT_WIKI_LOCALE,
  type WikiSlugLookup,
} from "@aov/ui/lib/wiki-routes"
import type { PageMeta } from "./page-meta.ts"

/**
 * Whether a page has text of its own in its language. One that shows another language's text repeats that page, so it
 * stays out of search results (ADR-039): its text came from a fallback, or its entry has no slug in the language, which
 * the backend gives only to a name of that language (a name copied from Vietnamese is not one). Without the index, only
 * the text decides.
 */
export function inOwnLanguage(meta: PageMeta, lookup: WikiSlugLookup | undefined) {
  if (meta.contentLocale && meta.contentLocale !== meta.locale) return false
  const subject = wikiPathSubject(meta.path)
  if (!subject || !isWikiLocale(meta.locale)) return true
  // A language that reads another one's addresses has no slugs of its own; only the text can tell.
  if (addressLocale(meta.locale) !== meta.locale) return meta.contentLocale === meta.locale
  if (!lookup) return true
  return !!lookup.find(subject.kind, subject.code, meta.locale)?.slugs[meta.locale]
}

/**
 * The page's description with its addresses in its language: the canonical path and the breadcrumbs. A page without
 * text of its own is unindexed.
 */
export function localizedPageMeta(meta: PageMeta, lookup: WikiSlugLookup | undefined): PageMeta {
  const locale = isWikiLocale(meta.locale) ? meta.locale : DEFAULT_WIKI_LOCALE
  const address = (path: string) => localizeWikiPath(path, locale, lookup)
  return {
    ...meta,
    path: address(meta.path),
    breadcrumbs: meta.breadcrumbs?.map((crumb) => ({ ...crumb, path: address(crumb.path) })),
    noindex: meta.noindex || !inOwnLanguage(meta, lookup) || undefined,
  }
}
