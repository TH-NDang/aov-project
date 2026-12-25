/** Dates written in a language, with nothing of React: the jobs that write static pages format dates too. */

export function usableLocale(locale: string) {
  try {
    return Intl.getCanonicalLocales(locale)[0] ?? "vi-VN"
  } catch {
    return "vi-VN"
  }
}

/**
 * How dates are written in a language. Thai counts Buddhist years unless told otherwise (2026 is 2569), while names in
 * the same text, such as "APL 2026", keep the common year, so dates keep it too.
 */
export const dateFormat = (locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(usableLocale(locale), { calendar: "gregory", ...options })
