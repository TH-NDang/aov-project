import { regionOfCountry } from "@aov/community-contracts/qualification"

/** The region a browser set to one of these languages is most likely read in. */
const BY_LANGUAGE: readonly (readonly [language: RegExp, region: string])[] = [
  [/^vi\b/i, "VN"],
  [/^th\b/i, "TH"],
  [/^zh-(hk|hant-hk)\b/i, "HK"],
  [/^zh-(tw|hant)\b/i, "TW"],
  [/^id\b/i, "ID"],
  [/^ja\b/i, "JP"],
  [/^ms\b/i, "MY"],
  [/^(fil|tl)\b/i, "PH"],
]

/**
 * The region whose clock a time zone is. Bangkok is left out: Windows gives that zone to every country on its clock
 * whose region was never set, Vietnam among them, so it says nothing by itself.
 */
const BY_ZONE: Record<string, string> = {
  "Asia/Ho_Chi_Minh": "VN",
  "Asia/Taipei": "TW",
  "Asia/Hong_Kong": "HK",
  "Asia/Macau": "MO",
  "Asia/Jakarta": "ID",
  "Asia/Pontianak": "ID",
  "Asia/Makassar": "ID",
  "Asia/Jayapura": "ID",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Kuching": "MY",
  "Asia/Singapore": "SG",
  "Asia/Manila": "PH",
  "Asia/Tokyo": "JP",
}

/**
 * The region of a reader who has not chosen one in their account: by the languages of the browser, then by its clock,
 * then the home of the site for one who reads it in Vietnamese. Null when nothing tells.
 */
export function guessedRegion(languages: readonly string[], timeZone: string, locale: string) {
  for (const language of languages) {
    const known = BY_LANGUAGE.find(([pattern]) => pattern.test(language))
    if (known) return known[1]
  }
  return BY_ZONE[timeZone] ?? (locale === "vi" ? "VN" : null)
}

/** The channels of no single region, as the service files them. */
export const GLOBAL_REGION = "GLOBAL"

/**
 * Which of `regions`, those with an official channel, speaks to a reader of `home`: their own, the one their country
 * plays with (Hong Kong with Taiwan), else the global channel. Null, for all of them, when there is none of these.
 */
export function regionFor(home: string | null, regions: readonly string[]) {
  const played = regionOfCountry(home)
  return [home, played, GLOBAL_REGION].find((region) => region && regions.includes(region)) ?? null
}
