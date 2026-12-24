// The game's texts about a place, cut into pieces that can be read at a glance. No React and no DOM.

/** One thing a text says, with the name the game gives it when it has one. */
export interface Point {
  label: string | null
  text: string
}

/** A line longer than this is read as its sentences, a point each. */
const LONG = 120
/** The longest name before a colon; more than that is a sentence with a colon in it. */
const LABEL = 40

/** The points of a text: a line each, a long line its sentences, without the dashes the game writes before them. */
export function pointsOf(body: string | null | undefined): Point[] {
  const lines = (body ?? "").split("\n").map((line) => line.replace(/^\s*[-•]\s*/, "").trim())
  return lines.filter(Boolean).flatMap((line) => {
    const colon = line.indexOf(": ")
    const named = colon > 0 && colon <= LABEL && !line.slice(0, colon).includes(". ")
    const label = named ? line.slice(0, colon) : null
    const said = named ? line.slice(colon + 2) : line
    if (said.length <= LONG) return [{ label, text: said }]
    // A full stop ends a sentence only before a capital, so "2.5" and shortened words stay whole.
    const sentences = said.split(/(?<=[.!?])\s+(?=\p{Lu})/u)
    return sentences.map((text, index) => ({ label: index ? null : label, text }))
  })
}

/** A number of the game with its sign, its range and the unit after it. */
const NUMBER =
  /(?:(?:(?:phút|giây)(?: thứ)?|cấp|minute|level)\s)?[+−-]?\d+(?:[.,:]\d+)*(?:\s?[-–]\s?\d+(?:[.,]\d+)*)?(?:\s?%|\s(?:giây|phút|vàng|lần|đợt|máu|năng lượng|seconds?|minutes?|gold|times|waves?|health|mana)(?!\p{L}))?/giu

/** A text in runs, those that carry a number apart, so the eye finds them first. */
export function runsOf(text: string): { text: string; strong: boolean }[] {
  const runs: { text: string; strong: boolean }[] = []
  let from = 0
  for (const found of text.matchAll(NUMBER)) {
    if (found.index > from) runs.push({ text: text.slice(from, found.index), strong: false })
    runs.push({ text: found[0], strong: true })
    from = found.index + found[0].length
  }
  if (from < text.length) runs.push({ text: text.slice(from), strong: false })
  return runs
}

/** How many points the first part of a card shows before the reader asks for the rest. */
export const FIRST = 3
/** A part no longer than this is read faster than its fold is opened. */
const SHORT = 110

/** Whether a part waits folded under its title: any but the first one, unless it is short. */
export const isFolded = (points: readonly Point[], index: number) =>
  index > 0 && points.reduce((sum, { label, text }) => sum + (label?.length ?? 0) + text.length, 0) > SHORT
