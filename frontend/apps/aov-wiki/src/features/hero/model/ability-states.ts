import { skillTextLines, type SkillTextLine } from "@aov/ui/lib/skill-text"

/** How much of a line's letters must be shared for the two to be one line, told from two lines on the same subject. */
const SAME_LINE = 0.6

/** The words of a line without its colours, references and marks. */
export const plainLine = (value: string) => value.replace(/<\/?[a-z]+(?:=[^>]*)?>/gi, "").trim()

/**
 * The pairs of letters of a line, however the language writes its words. Numbers are left out: a patch changes those, and
 * the line stays the same line.
 */
function letterPairs(value: string) {
  const letters = plainLine(value)
    .normalize("NFC")
    .toLocaleLowerCase("vi")
    .replace(/[^\p{L}\p{M}]+/gu, "")
  const pairs = new Map<string, number>()
  for (let n = 0; n < letters.length - 1; n++) {
    const pair = letters.slice(n, n + 2)
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1)
  }
  return { pairs, size: Math.max(letters.length - 1, 0) }
}

/** How alike two lines are, from 0 for nothing in common to 1 for the same words. */
export function lineLikeness(one: string, other: string) {
  const a = letterPairs(one)
  const b = letterPairs(other)
  if (!a.size || !b.size) return 0
  let shared = 0
  for (const [pair, count] of a.pairs) shared += Math.min(count, b.pairs.get(pair) ?? 0)
  return (2 * shared) / (a.size + b.size)
}

const figuresOf = (value: string): string[] => plainLine(value).match(/\d+(?:\.\d+)?/g) ?? []

/** How many of the figures of one line the other has too: a patch changes some, two versions of an ability differ in others. */
function sharedFigures(one: string, other: string) {
  const left = figuresOf(other)
  return figuresOf(one).filter((figure) => {
    const at = left.indexOf(figure)
    if (at >= 0) left.splice(at, 1)
    return at >= 0
  }).length
}

/** A line begun with a capital, for one that followed its own name in the text and now stands without it. */
const begun = (text: string) =>
  text.replace(/^((?:<[^>]+>)*)(\p{Ll})/u, (_, tags, letter) => tags + letter.toUpperCase())

/**
 * Shares the lines of an ability's text out among its states. What an editor wrote on a state quotes the lines that are
 * about it: such a line is read from the ability's own text, which follows the patches, and stands under the state alone. A
 * line the text does not have is the editor's own and is shown as written. `rest` is what no state quotes.
 */
export function splitByStates(lines: readonly SkillTextLine[], states: readonly { effect?: string | null }[]) {
  const quoted = new Set<SkillTextLine>()
  const byState = states.map((state) =>
    (skillTextLines(state.effect) ?? []).map((said): SkillTextLine => {
      const best = lines
        .map((line) => ({
          line,
          likeness: lineLikeness(line.text, said.text),
          figures: sharedFigures(line.text, said.text),
        }))
        // The same words may stand once for the usual ability and once for the state, with other figures.
        .sort((a, b) => b.likeness - a.likeness || b.figures - a.figures)[0]
      if (!best || best.likeness < SAME_LINE) return said
      quoted.add(best.line)
      // Left without its name by the editor, the line is about the state's own heading, which says it.
      return said.lead ? best.line : { ...best.line, lead: null, text: begun(best.line.text) }
    }),
  )
  return { byState, rest: lines.filter((line) => !quoted.has(line)) }
}
