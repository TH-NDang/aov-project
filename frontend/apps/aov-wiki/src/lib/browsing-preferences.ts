import { isWikiLocale, type WikiLocale } from "@aov/ui/lib/wiki-routes"

/**
 * The market and language the reader last browsed in, kept in the browser. The language of a page is its address
 * prefix (ADR-039); the saved one decides where `/` and the addresses from before the prefixes lead. `picked` is the
 * one the reader chose themselves, which a link sent in another language opens in (ADR-106).
 */
const PREFERENCE_KEY = "aov-wiki:browsing:v1"

export interface BrowsingPreferences {
  region?: string
  locale?: WikiLocale
  picked?: WikiLocale
}

export function readBrowsingPreferences(): BrowsingPreferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PREFERENCE_KEY) ?? "{}")
    if (!value || typeof value !== "object") return {}
    const saved = value as Record<string, unknown>
    return {
      region: typeof saved.region === "string" && /^[A-Z]{2,16}$/.test(saved.region) ? saved.region : undefined,
      locale: isWikiLocale(saved.locale) ? saved.locale : undefined,
      picked: isWikiLocale(saved.picked) ? saved.picked : undefined,
    }
  } catch {
    return {}
  }
}

function save(preferences: BrowsingPreferences) {
  try {
    localStorage.setItem(PREFERENCE_KEY, JSON.stringify(preferences))
  } catch {
    /* Preferences are optional when storage is unavailable. */
  }
}

/** Keeps where the reader is browsing; a language they picked stays picked. */
export const saveBrowsingPreferences = (last: { region: string; locale: WikiLocale }) =>
  save({ ...readBrowsingPreferences(), ...last })

/** Keeps the language a reader chose, from the language menu or beside a link that opened in another one. */
export const pickLocale = (picked: WikiLocale) => save({ ...readBrowsingPreferences(), picked })
