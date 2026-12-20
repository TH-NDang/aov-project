// Tailwind's group-has-* and peer-has-* variants build `:is(:where(.group):has(…) *)`: a :has() that stands ahead of
// the element it styles. With one such rule in a stylesheet Chrome stops narrowing what a change can touch, and any
// change to an attribute or class that some :has() mentions (an image's data-state when it loads, aria-expanded, open,
// a menu's data-state) restyled the whole Wiki page: about 140 ms each on the hero list in the laptop's browser, felt as
// stalls while the page scrolled (owner, 20/12/2026). Every app's stylesheet scans every app and this library
// (globals.css @source), so one use anywhere reached all of them. Put the :has() on the group itself and hand the value
// down: `has-data-[slot=x]:[--its-gap:…]` on the group, `gap-[var(--its-gap,…)]` on the child.

export const HAS_AHEAD_HINT =
  "Put the :has() on the group itself and hand the value down with a custom property, e.g. " +
  "`has-data-[slot=x]:[--its-gap:…]` on the group and `gap-[var(--its-gap,…)]` on the child."

const HAS_AHEAD = /(?<![\w-])(?:group|peer)-has-[^\s"'`]*|(?<![\w-])has-\[[^\s"'`]*\]:\[&[^\s"'`]*/g

export function hasAheadOffenders(text: string): string[] {
  return text
    .split("\n")
    .flatMap((line, index) => [...line.matchAll(HAS_AHEAD)].map((match) => `:${index + 1} ${match[0]}`))
}

/**
 * Stream and Admin rules written with a :has() ahead of what they style before this check came (20/12/2026),
 * `<file>|<selector>`. The list only shrinks.
 */
export const KNOWN_HAS_AHEAD = new Set<string>([
  'fights.css|.esp-fight-highlight:has([data-state="checked"]) > svg',
  "studio.css|.esp-next:has(> button + button) .esp-next-at",
  "title-shelf.css|.ts-title:has(a):hover strong",
  "circuit-honours.css|.tn-honour > a:hover strong, .tn-honour > a:not(:has(strong)):hover .tn-honour-season, .tn-honour > p > a:hover",
  "community.css|.hub-content-split:has(.cp-featured) .cp-follow-suggestions",
  "feed-pages.css|.fp-org:has(a:hover) .fp-org-cover > img",
  "feed-pages.css|.fp :is(.fp-org, .fp-circuit):has(a:hover) a",
  "bracket-node.css|.tn-node:has(.tn-node-stop) .tn-node-head > :last-child",
  "game-line.css|.tn-line:has([data-marked]) .tn-line-picks > span:not([data-marked]) > :first-child",
  "match-head.css|.tn-duel-score:has(> b[data-lost]) > b:not([data-lost])",
  'player-hero-kit.css|.tn-kit-setup:has(> ul > [data-row="items"]) > ul',
  "standings-race.css|.tn-stand-table:has(> input:focus-visible) .tn-race-axis > [data-now]",
  "story-cell.css|.tn-story-track:has(> .tn-story-readout) .tn-story-label",
  "watch-top.css|.tn-room-what:has(> .tn-room-best) > p > span:first-child:not(:last-child)",
  "watch-top.css|.tn-room-what:has(> :is(.tn-room-best, .tn-room-live)) > p",
  "watch-top.css|.tn-room-top:has(:is(.tn-room-best, .tn-room-live)) .tn-room-mark",
])

function topLevel(text: string, split: (char: string, depth: number) => boolean): string[] {
  const parts: string[] = []
  let depth = 0
  let part = ""
  for (const char of text) {
    if (char === "(" || char === "[") depth += 1
    if (char === ")" || char === "]") depth -= 1
    if (split(char, depth)) {
      parts.push(part)
      part = ""
    } else part += char
  }
  parts.push(part)
  return parts
}

/** The selector lists inside :is(), :where() and :not() of a selector, each of which can hold a :has() ahead too. */
function innerLists(selector: string): string[] {
  const lists: string[] = []
  for (const match of selector.matchAll(/:(?:is|where|not)\(/g)) {
    let depth = 1
    let end = match.index + match[0].length
    for (; end < selector.length && depth > 0; end += 1) {
      if (selector[end] === "(") depth += 1
      if (selector[end] === ")") depth -= 1
    }
    lists.push(selector.slice(match.index + match[0].length, end - 1))
  }
  return lists
}

/** Whether a :has() stands in a compound before the last combinator, so it decides about other elements. */
export function hasAhead(selector: string): boolean {
  const ahead = topLevel(selector, (char, depth) => char === "," && depth === 0).some((complex) => {
    const compounds = topLevel(complex.trim(), (char, depth) => depth === 0 && /[\s>+~]/.test(char))
    return compounds.slice(0, -1).some((compound) => compound.includes(":has("))
  })
  return ahead || innerLists(selector).some(hasAhead)
}

export function hasAheadCssOffenders(text: string, path: string): string[] {
  const file = path.split(/[\\/]/).pop()
  const source = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
  return [...source.matchAll(/([^{};]+)\{/g)].flatMap((match) => {
    const selector = match[1]!.trim().replace(/\s+/g, " ")
    if (selector.startsWith("@") || !selector.includes(":has(") || !hasAhead(selector)) return []
    if (KNOWN_HAS_AHEAD.has(`${file}|${selector}`)) return []
    const line = source.slice(0, match.index).split("\n").length
    return [`:${line} ${selector}`]
  })
}
