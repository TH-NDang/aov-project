/**
 * The interface words of the languages the code does not write: every phrase stands in the code in Vietnamese and
 * English, and a phrasebook gives its words in one more language, by the English phrase (ADR-084).
 *
 * A phrase with values in it is written once, with `{0}`, `{1}` in the order the English names them:
 * `"{0} of {1} heroes": "{1} 位英雄中的 {0} 位"`. Two uses of one English phrase that need different words are told apart
 * by the Vietnamese one, after `@@`: `"<English>@@<Vietnamese>"`.
 */
export type Phrases = Readonly<Record<string, string>>

/** Between an English phrase and the Vietnamese one that tells which use of it is meant. */
export const SENSE_MARK = "@@"

const PLACEHOLDER = /\{(\d+)\}/g

interface Pattern {
  matches: RegExp
  words: string
}

interface Phrasebook {
  exact: ReadonlyMap<string, string>
  patterns: readonly Pattern[]
  /** Phrases already looked up, by the English one; null for one the book does not have. */
  known: Map<string, string | null>
}

/** Phrases with values change with every number on a page, so what was looked up is dropped once it grows past this. */
const KNOWN_LIMIT = 4000

const books = new Map<string, Phrasebook>()

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

function patternOf(phrase: string, words: string): Pattern & { literal: number } {
  const parts = phrase.split(PLACEHOLDER)
  // `split` with a group gives text, number, text, number, … text.
  const source = parts.map((part, index) => (index % 2 ? "([\\s\\S]+?)" : escaped(part))).join("")
  return {
    matches: new RegExp(`^${source}$`),
    words,
    literal: parts.filter((_, index) => index % 2 === 0).join("").length,
  }
}

/** Gives a language its words; a later call replaces the earlier book. */
export function registerPhrases(locale: string, phrases: Phrases) {
  const exact = new Map<string, string>()
  const patterns: (Pattern & { literal: number })[] = []
  for (const [phrase, words] of Object.entries(phrases)) {
    if (phrase.search(PLACEHOLDER) >= 0) patterns.push(patternOf(phrase, words))
    else exact.set(phrase, words)
  }
  // The phrase with the most words of its own says best what the text is.
  patterns.sort((left, right) => right.literal - left.literal)
  books.set(locale, { exact, patterns, known: new Map() })
}

export const hasPhrases = (locale: string) => books.has(locale)

function lookUp(book: Phrasebook, english: string) {
  const exact = book.exact.get(english)
  if (exact !== undefined) return exact
  for (const pattern of book.patterns) {
    const found = pattern.matches.exec(english)
    // A value can be a phrase itself, such as the country in "Released in Taiwan".
    if (found)
      return pattern.words.replace(PLACEHOLDER, (_, index: string) => {
        const value = found[Number(index) + 1] ?? ""
        return book.exact.get(value) ?? value
      })
  }
  return null
}

let onMissing: ((locale: string, vietnamese: string, english: string) => void) | undefined

/** Hears of every phrase a book does not have, for the check that lists them. */
export function watchMissingPhrases(listener: typeof onMissing) {
  onMissing = listener
}

/** A phrase in a language that has a book; without words of its own it stays English. */
export function translatePhrase(locale: string, vietnamese: string, english: string) {
  const book = books.get(locale)
  if (!book) return english
  const sense = book.exact.get(`${english}${SENSE_MARK}${vietnamese}`)
  if (sense !== undefined) return sense
  let words = book.known.get(english)
  if (words === undefined) {
    if (book.known.size >= KNOWN_LIMIT) book.known.clear()
    words = lookUp(book, english)
    book.known.set(english, words)
  }
  // A name that both languages write alike, such as "YouTube", needs no words of its own.
  if (words === null && english.trim() && vietnamese !== english) onMissing?.(locale, vietnamese, english)
  return words ?? english
}
