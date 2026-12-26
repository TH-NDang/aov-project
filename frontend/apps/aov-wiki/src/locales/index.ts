import { registerPhrases, type Phrases } from "@aov/ui/lib/phrasebook"
import type { WikiLocale } from "@aov/ui/lib/wiki-routes"

/** The interface words of each language the code does not write itself (ADR-084), each in a file of its own. */
const BOOKS: Partial<Record<WikiLocale, () => Promise<{ phrases: Phrases }>>> = {
  "zh-TW": () => import("./zh-tw.ts"),
  "th-TH": () => import("./th-th.ts"),
  "id-ID": () => import("./id-id.ts"),
}

export const needsPhrases = (locale: WikiLocale) => locale in BOOKS

/** Loads a language's words and makes `localeText` write them; pages in it wait for this. */
export async function loadPhrases(locale: WikiLocale) {
  const book = await BOOKS[locale]?.()
  if (book) registerPhrases(locale, book.phrases)
}
