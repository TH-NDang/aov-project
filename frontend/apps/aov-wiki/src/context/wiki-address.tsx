import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  createPath,
  parsePath,
  Router,
  UNSAFE_createBrowserHistory as createBrowserHistory,
  type Navigator,
  type To,
} from "react-router"
import { useQuery } from "@tanstack/react-query"
import {
  DEFAULT_WIKI_LOCALE,
  localizeWikiPath,
  wikiAddressLocale,
  type WikiLocale,
  type WikiSlugLookup,
} from "@aov/ui/lib/wiki-routes"
import { resolveWikiAddress } from "../lib/address-resolution"
import { preparePhrases, usePhrasesReady } from "../lib/phrasebooks"
import { slugIndexQuery } from "../lib/slug-index-api"
import { arrivalLocale } from "../lib/arrival"
import { pickLocale, readBrowsingPreferences } from "../lib/browsing-preferences"
import { prerenderedInternalPath } from "../lib/prerendered-page"

/**
 * The Wiki's addresses carry the language and a slug per language (ADR-039): `/vi/tuong/ngo-khong`. The routes, pages
 * and links of the app keep using the language-free internal path, `/hero/wukong`. This router sits between them: the
 * app sees the internal location, and every link, `navigate` and history entry it makes gets the address of the page's
 * language. Older addresses without a prefix, and addresses with a code, another language's slug or an earlier slug,
 * are replaced by the canonical one.
 */

interface WikiAddressValue {
  /** The language of the page, from its address prefix. */
  locale: WikiLocale
  /** The address a reader sees for an internal path, in the page's language or in `locale`. */
  address: (path: string, locale?: WikiLocale) => string
  /** Opens the same page in another language, which is the reader's from then on. */
  switchLocale: (locale: WikiLocale) => void
  /** The language of the link that brought the reader here, when it opened in theirs instead (ADR-106). */
  sentIn: WikiLocale | undefined
  /** Puts away the note about `sentIn`. */
  dismissSentIn: () => void
  /** The slug index, once it has arrived. */
  lookup: WikiSlugLookup | undefined
}

const WikiAddressContext = createContext<WikiAddressValue | null>(null)

export function useWikiAddress() {
  const value = useContext(WikiAddressContext)
  if (!value) throw new Error("WikiRouter is required.")
  return value
}

function localizedNavigator(
  history: ReturnType<typeof createBrowserHistory>,
  locale: WikiLocale,
  lookup: WikiSlugLookup | undefined,
): Navigator {
  const addressOf = (to: To) => {
    const path = typeof to === "string" ? parsePath(to) : to
    return path.pathname ? parsePath(localizeWikiPath(createPath(path), locale, lookup)) : path
  }
  return {
    createHref: (to) => history.createHref(addressOf(to)),
    createURL: (to) => history.createURL(addressOf(to)),
    // Route matching encodes the internal path, which stays as it is.
    encodeLocation: (to) => history.encodeLocation(to),
    go: (delta) => history.go(delta),
    push: (to, state) => history.push(addressOf(to), state),
    replace: (to, state) => history.replace(addressOf(to), state),
  }
}

export function WikiRouter({ children }: { children: ReactNode }) {
  const [history] = useState(() => createBrowserHistory({ v5Compat: true }))
  const [state, setState] = useState({ action: history.action, location: history.location })
  // Only the page a link opened moves to the reader's language; from there on the reader goes where they choose.
  const [opened] = useState(state.location)
  const [sentIn, setSentIn] = useState<WikiLocale>()
  useLayoutEffect(
    () =>
      history.listen((next) =>
        startTransition(() => {
          setState(next)
          // Who reads on has settled for the language.
          if (next.action === "PUSH") setSentIn(undefined)
        }),
      ),
    [history],
  )
  const index = useQuery(slugIndexQuery)
  const lookup = index.data
  const preferences = readBrowsingPreferences()
  const resolved = resolveWikiAddress(state.location, {
    lookup,
    indexSettled: !index.isPending,
    savedLocale: preferences.picked ?? preferences.locale,
    arrivalLocale: state.location === opened ? arrivalLocale() : undefined,
    prerendered: prerenderedInternalPath(state.location.pathname),
  })

  const redirect = resolved.kind === "redirect" ? resolved.to : resolved.kind === "render" && resolved.replaceWith
  const sent = resolved.kind === "redirect" ? resolved.sentIn : undefined
  useLayoutEffect(() => {
    if (!redirect) return
    history.replace(redirect, history.location.state)
    if (sent) setSentIn(sent)
  }, [history, redirect, sent])

  const locale =
    resolved.kind === "render" ? resolved.locale : (wikiAddressLocale(state.location.pathname) ?? DEFAULT_WIKI_LOCALE)
  const navigator = useMemo(() => localizedNavigator(history, locale, lookup), [history, locale, lookup])
  const internalPath = resolved.kind === "render" ? resolved.internalPath : undefined
  const search = resolved.kind === "render" ? resolved.search : ""
  const location = useMemo(
    () => internalPath && { ...state.location, pathname: internalPath, search },
    [state.location, internalPath, search],
  )
  const address = useCallback(
    (path: string, to: WikiLocale = locale) => localizeWikiPath(path, to, lookup),
    [locale, lookup],
  )
  const switchLocale = useCallback(
    (to: WikiLocale) => {
      if (!location) return
      pickLocale(to)
      setSentIn(undefined)
      if (to === locale) return
      // The page stays as it is until the other language's words are there.
      void preparePhrases(to).then(() =>
        history.push(localizeWikiPath(createPath(location), to, lookup), location.state),
      )
    },
    [history, location, locale, lookup],
  )
  const dismissSentIn = useCallback(() => setSentIn(undefined), [])
  const value = useMemo(
    () => ({ locale, address, switchLocale, lookup, sentIn, dismissSentIn }),
    [locale, address, switchLocale, lookup, sentIn, dismissSentIn],
  )

  const ready = usePhrasesReady(locale)

  // A redirect, an address waiting for the slug index or a language waiting for its words shows nothing for the moment
  // it takes.
  if (!location || resolved.kind !== "render" || !ready) return null
  return (
    <Router location={location} navigationType={state.action} navigator={navigator}>
      <WikiAddressContext.Provider value={value}>{children}</WikiAddressContext.Provider>
    </Router>
  )
}
