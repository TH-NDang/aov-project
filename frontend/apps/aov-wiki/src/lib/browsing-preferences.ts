import { isWikiLocale, type WikiLocale } from "@aov/ui/lib/wiki-routes"

/**
 * The market and language the reader last browsed in, kept in the browser. The language of a page is its address
 * prefix (ADR-039); the saved one only decides where `/` and the addresses from before the prefixes lead.
 */
const PREFERENCE_KEY = "aov-wiki:browsing:v1"

export interface BrowsingPreferences {
  region?: string
  locale?: WikiLocale
}

export function readBrowsingPreferences(): BrowsingPreferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PREFERENCE_KEY) ?? "{}")
    if (!value || typeof value !== "object") return {}
    const saved = value as Record<string, unknown>
    return {
      region: typeof saved.region === "string" && /^[A-Z]{2,16}$/.test(saved.region) ? saved.region : undefined,
      locale: isWikiLocale(saved.locale) ? saved.locale : undefined,
    }
  } catch {
    return {}
  }
}

export function saveBrowsingPreferences(preferences: { region: string; locale: WikiLocale }) {
  try {
    localStorage.setItem(PREFERENCE_KEY, JSON.stringify(preferences))
  } catch {
    /* Preferences are optional when storage is unavailable. */
  }
}
