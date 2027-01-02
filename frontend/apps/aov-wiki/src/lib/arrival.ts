import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import type { WikiLocale } from "@aov/ui/lib/wiki-routes"
import { readBrowsingPreferences } from "./browsing-preferences.ts"
import { preparePhrases } from "./phrasebooks.ts"
import { deviceLocale, readerDevice } from "./reader-home.ts"

/**
 * How a reader came to the page, for a link someone sent them: it opens in the reader's own language, whichever one it
 * was sent in (ADR-105). Chat apps leave no trace, so every way in from outside counts as a sent link, except those
 * that already chose a language or must see the page they asked for.
 */
export interface ArrivalSigns {
  /** The type of the page's navigation entry; a reload or a step back keeps the page as it was. */
  navigation: string | undefined
  referrer: string
  /** The origins of this site and of Stream, whose links already follow the reader. */
  own: readonly string[]
  userAgent: string
  /** A program drives the browser. */
  automated: boolean
}

/** Search engines match the language of a result to the reader by the page's hreflang links. */
const SEARCH =
  /^(?:(?:www|m|search|r\.search|[a-z]{2})\.)*(?:google|bing|yahoo|duckduckgo|yandex|baidu|ecosia|coccoc|naver|qwant|startpage)\.[a-z.]+$/i
const SEARCH_APP = /^android-app:\/\/com\.google\.android\.googlequicksearchbox/i
/** Crawlers must find every language at its own address; the proxy knows preview bots by the same words. */
const ROBOT = /bot|crawl|spider|slurp|externalhit|preview|lighthouse|inspectiontool|headless/i

export function arrivedByLink({ navigation, referrer, own, userAgent, automated }: ArrivalSigns) {
  if (navigation !== "navigate" || automated || ROBOT.test(userAgent)) return false
  if (!referrer) return true
  if (SEARCH_APP.test(referrer)) return false
  const from = URL.parse(referrer)
  return !from || (!own.includes(from.origin) && !SEARCH.test(from.hostname))
}

/** Set by address-redirect.js when it moved a reader to the default language without knowing theirs. */
const UNASKED_KEY = "aov-wiki:unasked"

function movedUnasked() {
  try {
    const unasked = sessionStorage.getItem(UNASKED_KEY) === "1"
    sessionStorage.removeItem(UNASKED_KEY)
    return unasked
  } catch {
    return false
  }
}

let wanted: WikiLocale | undefined

/** Read once, before the app starts: which language the page that opens it should be in, if any other will do. */
export function captureArrival() {
  const signs: ArrivalSigns = {
    navigation: (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type,
    referrer: document.referrer,
    own: [
      window.location.origin,
      new URL(publicSiteUrl(import.meta.env.VITE_STREAM_URL, 5174, window.location.origin)).origin,
    ],
    userAgent: navigator.userAgent,
    automated: navigator.webdriver,
  }
  // The address that moved the reader here was on this site, so only its note tells that they came from outside.
  const unasked = movedUnasked() && arrivedByLink({ ...signs, referrer: "" })
  wanted =
    unasked || arrivedByLink(signs) ? (readBrowsingPreferences().picked ?? deviceLocale(readerDevice())) : undefined
  // The words load beside the slug index, which the move to another language waits for.
  if (wanted) void preparePhrases(wanted)
}

/** The language wanted for the page the app opens on; undefined leaves it as its address says. */
export const arrivalLocale = () => wanted
