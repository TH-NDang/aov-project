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

/** The region whose clock a time zone is. */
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
 * Bangkok's zone is not in the table: Windows gives it to every country on its clock whose region was never set,
 * Vietnam among them, so there it says nothing by itself.
 */
export const WINDOWS_SHARED_ZONE = "Asia/Bangkok"

/**
 * The region a reader most likely is in, when they have not said: by the languages of the browser, then by its clock.
 * English says nothing, since devices everywhere are left in it. Null when nothing tells. A caller that knows the
 * device does not run Windows says so, and Bangkok's clock counts too.
 */
export function guessedRegion(languages: readonly string[], timeZone: string, { windows = true } = {}) {
  for (const language of languages) {
    const known = BY_LANGUAGE.find(([pattern]) => pattern.test(language))
    if (known) return known[1]
  }
  if (timeZone === WINDOWS_SHARED_ZONE && !windows) return "TH"
  return BY_ZONE[timeZone] ?? null
}
