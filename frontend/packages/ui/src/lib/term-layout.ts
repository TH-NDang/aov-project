import { paragraphStyles } from "./rich-text-blocks.ts"

/**
 * How the glossary lays out its terms, shared so the Wiki and Admin set the same terms side by side. A short
 * explanation takes a card of normal width; a long one, or one with a table, takes a row of its own.
 */

/** An explanation this long, or one that holds a table, needs a row of its own instead of a third of one. */
const LONG_EXPLANATION = 320

/** A part of an explanation that stands as a block of its own: an example table or a styled paragraph. */
const PART = new RegExp(`<(exampletable|${Object.keys(paragraphStyles).join("|")})>[\\s\\S]*?</\\1>`, "gi")

/** Markup the reader does not see: a reference shows only its label, so `<ref=item:…>` must not count as text. */
const MARKUP = /<\/?[a-z][^<>]*>/gi

/** How many characters of an explanation the reader sees. */
export const shownLength = (description: string) => description.replace(MARKUP, "").length

export const readsWide = (description: string) =>
  description.includes("<exampletable>") || shownLength(description) > LONG_EXPLANATION

/**
 * Whether an explanation is made only of parts (the rule, its example, its note), so its parts can stand side by side.
 * Running text cannot be laid out that way: each word run and each reference in it would become a column of its own.
 */
export const readsInParts = (description: string) =>
  description.trim() !== "" && description.replace(PART, "").trim() === ""

/**
 * How the last short terms share their rows, so no term is left alone in one. `fromEnd` is 1 for the last short term.
 * In two columns a single last term takes the whole row. In three columns a last row of two is split in halves, and a
 * last row of one is avoided by setting the last four terms two to a row.
 */
export function lastRowShare(short: number, fromEnd: number) {
  const left = short % 3
  return {
    two: short % 2 === 1 && fromEnd === 1 ? "full" : undefined,
    three: short === 1 ? "full" : (left === 1 && fromEnd <= 4) || (left === 2 && fromEnd <= 2) ? "half" : undefined,
  } as const
}
