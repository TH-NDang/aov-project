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
        .map((line) => ({ line, likeness: lineLikeness(line.text, said.text) }))
        .reduce<{ line: SkillTextLine; likeness: number } | null>(
          (top, next) => (next.likeness > (top?.likeness ?? 0) ? next : top),
          null,
        )
      if (!best || best.likeness < SAME_LINE) return said
      quoted.add(best.line)
      // Left without its name by the editor, the line is about the state's own heading, which says it.
      return said.lead ? best.line : { ...best.line, lead: null }
    }),
  )
  return { byState, rest: lines.filter((line) => !quoted.has(line)) }
}
