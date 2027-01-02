import {
  DEFAULT_WIKI_LOCALE,
  isWikiLocale,
  localizeWikiPath,
  readWikiAddress,
  wikiPathSubject,
  type WikiLocale,
  type WikiSlugLookup,
} from "@aov/ui/lib/wiki-routes"

/** What the address a reader opened leads to (ADR-039). */
export type ResolvedAddress =
  /** The page to show at its internal path; `replaceWith` is its canonical address when the reader's is another. */
  | { kind: "render"; locale: WikiLocale; internalPath: string; search: string; replaceWith?: string }
  /**
   * The address moves: one from before the language prefixes to the page in a language, and a link that was sent in
   * another language, `sentIn`, to the same page in the reader's (ADR-105).
   */
  | { kind: "redirect"; to: string; sentIn?: WikiLocale }
  /** An address whose entry cannot be told before the slug index arrives. */
  | { kind: "wait" }

export interface AddressContext {
  /** The slug index, once it has arrived. */
  lookup: WikiSlugLookup | undefined
  /** The slug index has answered or failed, so waiting longer would not help. */
  indexSettled: boolean
  /** The language the reader picked, or browsed in last. */
  savedLocale: WikiLocale | undefined
  /** The reader's own language, only while the page is the one a link from outside opened. */
  arrivalLocale?: WikiLocale
  /** The internal path the static page served at this address names, if one was. */
  prerendered: string | undefined
}

/** The language is the prefix now; the parameter that used to carry it is dropped. */
function withoutLocale(search: string) {
  const params = new URLSearchParams(search)
  if (!params.has("locale")) return search
  params.delete("locale")
  return params.size ? `?${params}` : ""
}

export function resolveWikiAddress(
  location: { pathname: string; search: string; hash: string },
  { lookup, indexSettled, savedLocale, arrivalLocale, prerendered }: AddressContext,
): ResolvedAddress {
  const read = readWikiAddress(location.pathname, lookup)
  if (read.kind === "fixed")
    return {
      kind: "render",
      locale: savedLocale ?? DEFAULT_WIKI_LOCALE,
      internalPath: read.internalPath,
      search: location.search,
    }
  if (read.kind === "legacy") {
    // The language the address asked for, else the reader's last one, else the likeliest.
    const asked = new URLSearchParams(location.search).get("locale")
    const locale = isWikiLocale(asked) ? asked : (savedLocale ?? arrivalLocale ?? DEFAULT_WIKI_LOCALE)
    const target = `${read.internalPath}${withoutLocale(location.search)}${location.hash}`
    return { kind: "redirect", to: localizeWikiPath(target, locale, lookup) }
  }
  const search = withoutLocale(location.search)
  if (arrivalLocale && arrivalLocale !== read.locale) {
    const internalPath = (!lookup && prerendered) || read.internalPath
    // The slug of an entry in the other language comes from the index.
    if (!indexSettled && wikiPathSubject(internalPath)) return { kind: "wait" }
    const target = `${internalPath}${search}${location.hash}`
    return { kind: "redirect", to: localizeWikiPath(target, arrivalLocale, lookup), sentIn: read.locale }
  }
  // A static page names the page it was written for, so its address needs no index.
  if (!lookup && prerendered) return { kind: "render", locale: read.locale, internalPath: prerendered, search }
  // Without the index, a slug cannot be told from a code; the page would look for an entry that is not there.
  if (!lookup && !indexSettled && wikiPathSubject(read.internalPath)) return { kind: "wait" }
  const canonical = `${read.canonical}${search}${location.hash}`
  const current = `${location.pathname}${location.search}${location.hash}`
  return {
    kind: "render",
    locale: read.locale,
    internalPath: read.internalPath,
    search,
    replaceWith: canonical === current ? undefined : canonical,
  }
}
