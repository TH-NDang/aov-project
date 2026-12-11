// A card never says what it is with a coloured stripe down one side (owner's rule, 2026-12-10): the stripe reads as
// decoration, not as meaning. A state is a chip, a word or an icon in the content; a team's side is a small dot or a
// ring around its logo; the current page of a menu is a tinted row with accent text; a quote is a plain soft panel.
// This check finds the three ways a stripe was drawn: a one-sided border of 2px or more (a branch hook that also has a
// bottom border is a drawing, not a stripe), an inset shadow pushed to one side, and a thin bar at the left or right
// edge drawn by ::before or ::after; in Tailwind classes, border-l-2 and the like and shadow-[inset_3px_0…].

export const SIDE_STRIPE_HINT =
  "Show a state with a chip, word or icon in the content, a team side with a dot or a ring on its logo, the current " +
  "page with a tinted row and accent text, a quote as a plain soft panel: never a coloured stripe down one side."

/**
 * Lines and timelines that run down a page on purpose, `<file>|<selector>` from the time the rule came. The list only
 * shrinks.
 */
export const KNOWN_SIDE_LINES = new Set([
  // A stage's patches hang from one line with a dot per patch.
  "competition-format.css|.tn-patches > li",
  // Today across the season map's lanes.
  "season-map.css|.tn-map-today",
  // Arrows drawn with borders, pointing at the side that made a ban.
  'find-seat.css|.tn-find-seat[data-by="a"]::before',
  'find-seat.css|.tn-find-seat[data-by="b"]::before',
  // The curve of choices of an enchantment spot, drawn on its round side.
  "enchantment-set-builder.css|.esb-arc",
  'enchantment-set-builder.css|.esb-spot[data-edge="end"] > .esb-arc',
  // The grip of the handle that resizes the recording desk.
  "studio.css|.esp-split::before",
])

const ONE_SIDE = /(?:^|[;{\s])border-(left|right|inline-start|inline-end)\s*:\s*([\d.]+)px\s+solid/
const OTHER_SIDE = /(?:^|[;{\s])border-(top|bottom|block-start|block-end)\s*:\s*[\d.]+px/
// `inset 3px 0 <colour>`, with or without a blur and a spread of 0: one side lit, the others not.
const SIDE_SHADOW = /inset\s+-?([\d.]+)px\s+0(?:px)?(?:\s+[\d.]+(?:px)?)?(?:\s+0(?:px)?)?(?=\s+[^\d\s.-]|\s*[,;]|\s*$)/g
const BAR_WIDTH = /(?:^|[;{\s])(?:width|inline-size)\s*:\s*([\d.]+)px/
const SHORT = /(?:^|[;{\s])(?:height|block-size)\s*:\s*([\d.]+)px/
const TALL = /(?:^|[;{\s])(?:height\s*:\s*100%|top\s*:[^;]+;[\s\S]*bottom\s*:|bottom\s*:[^;]+;[\s\S]*top\s*:|inset\s*:)/
const AT_EDGE =
  /(?:^|[;{\s])(?:left|right)\s*:\s*(?:-[0-6]|[0-2])(?:px)?\s*;|(?:^|[;{\s])inset\s*:[^;]*\s(?:-?[0-2](?:px)?)\s*;/
const TAILWIND = /\b(?:border-[lrse]-(?:[2-8]|\[\d+px\])|shadow-\[inset_-?[2-9]px_0)/g

function line(text: string, index: number) {
  return text.slice(0, index).split("\n").length
}

function cssOffenders(text: string, path: string): string[] {
  const file = path.split(/[\\/]/).pop()!
  const found: string[] = []
  // Comments may hold braces and examples; blank them keeping the lines.
  const plain = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
  for (const match of plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1]!.trim().replace(/\s+/g, " ")
    const body = match[2]!
    if (KNOWN_SIDE_LINES.has(`${file}|${selector}`)) continue
    const at = line(plain, match.index + match[1]!.length)
    const border = ONE_SIDE.exec(body)
    if (border && Number(border[2]) >= 2 && !OTHER_SIDE.test(body)) {
      found.push(`:${at} ${selector} draws a ${border[2]}px border on its ${border[1]} side`)
      continue
    }
    const shadow = [...body.matchAll(SIDE_SHADOW)].find((match) => Number(match[1]) >= 2)
    if (shadow) {
      found.push(`:${at} ${selector} draws an inset shadow of ${shadow[1]}px on one side`)
      continue
    }
    const width = BAR_WIDTH.exec(body)
    const height = SHORT.exec(body)
    // A bar as short as 16px still reads as a stripe when it sits on the edge; a dot of 12px or less does not.
    const tall = TALL.test(body) || (height !== null && Number(height[1]) >= 16)
    const dot = height !== null && Number(height[1]) <= 12
    if (/::?(?:before|after)\b/.test(selector) && width && Number(width[1]) <= 5 && !dot && tall && AT_EDGE.test(body))
      found.push(`:${at} ${selector} draws a bar of ${width[1]}px at an edge`)
  }
  return found
}

function classOffenders(text: string): string[] {
  return [...text.matchAll(TAILWIND)].map((match) => `:${line(text, match.index)} ${match[0]}`)
}

/** Where a stylesheet or a component draws a coloured stripe down one side, as `:<line> <what>`. */
export function sideStripeOffenders(text: string, path: string): string[] {
  return path.endsWith(".css") ? cssOffenders(text, path) : classOffenders(text)
}
