import { translatePhrase } from "./phrasebook.ts"

/** Chooses the words of one piece of interface text in the reader's language, from its Vietnamese and its English. */
export type LocaleText = (vietnamese: string, english: string) => string

/** True for an English locale such as "en" or "en-US". */
export const isEnglishLocale = (locale: string | null | undefined) => !!locale && /^en\b/i.test(locale)

/** True for Vietnamese and for no locale at all: Vietnamese is the product's language. */
export const isVietnameseLocale = (locale: string | null | undefined) => !locale || /^vi\b/i.test(locale)

/**
 * The words of a locale: `localeText("en-US")(vietnamese, english)` gives the English words. Apps and shared
 * components call this instead of writing the same vi/en test again. Any other language reads its phrasebook, which
 * finds the words by the English phrase, and shows the English where the book has none (ADR-083).
 */
export function localeText(locale: string | null | undefined): LocaleText {
  if (isVietnameseLocale(locale)) return (vietnamese) => vietnamese
  if (isEnglishLocale(locale)) return (_, english) => english
  return (vietnamese, english) => translatePhrase(locale!, vietnamese, english)
}

/** The two languages of a phrase kept as a table's row, `[vietnamese, english]`. */
export type WordPair = readonly [vietnamese: string, english: string]

/** A table's row in a locale: `wordsIn("en-US", ["Tướng", "Hero"])`. */
export const wordsIn = (locale: string | null | undefined, words: WordPair) => localeText(locale)(words[0], words[1])

/** The language the page is written in, from `<html lang>`, which every app keeps in step with its choice. */
export const documentLocale = () => (typeof document !== "undefined" && document.documentElement.lang) || "vi-VN"

const MARKETS: Record<string, [string, string]> = {
  VN: ["Việt Nam", "Vietnam"],
  TH: ["Thái Lan", "Thailand"],
  TW: ["Đài Loan", "Taiwan"],
  ID: ["Indonesia", "Indonesia"],
  GLOBAL: ["Toàn cầu", "Global"],
}

/**
 * A game market's name in the reader's language. A name the service sent wins in Vietnamese, the language services
 * write; an unknown market keeps that name or its code.
 */
export function marketName(code: string, locale: string | null | undefined, given?: string | null) {
  const known = MARKETS[code]
  if (isVietnameseLocale(locale)) return given || known?.[0] || code
  return known ? wordsIn(locale, known) : (given ?? code)
}
