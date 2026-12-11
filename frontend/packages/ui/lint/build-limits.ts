// The limits of a build (ten arcana of a color, six items, one pair of boots, the pairing of secondary emblems) are
// declared once, in packages/ui/src/lib (arcana-page.ts, build-items.ts, enchantment-set.ts), so every picker that
// offers parts of a build hides the same things. This check finds a second declaration in an app or elsewhere in the
// library: a numeric constant named for stones, arcana, slots or held items, a list naming two of the groups a build
// holds one item of, or another pairing rule.

/** The files that declare the limits, which the check leaves alone. */
export const BUILD_LIMIT_HOMES = ["arcana-page.ts", "build-items.ts", "enchantment-set.ts"]

export const BUILD_LIMIT_HINT =
  "Import the limit from @aov/ui/lib/arcana-page, build-items or enchantment-set (frontend/docs/LUAT-BUILD.md); " +
  "a limit declared twice drifts apart."

// Board slots of the auto chess mode are not part of a build.
const NUMBER_LIMIT =
  /^\s*(?:export\s+)?const\s+((?!BOARD_)\w*(?:STONE|ARCANA|SLOT|HELD)\w*)\s*(?::\s*number\s*)?=\s*\d+\s*$/
const GROUP = `"(?:toc-chay|di-rung|phu-tro)"`
const GROUP_LIST = new RegExp(`\\[[^\\][]*?${GROUP}[^\\][]*?${GROUP}`, "g")
const PAIRING = /^\s*(?:export\s+)?(?:function|const)\s+pairsWith\b/

/** The lines of a source file that declare a build limit of their own, as `:<line> <text>`. */
export function buildLimitOffenders(text: string): string[] {
  const lines = text.split("\n")
  const found = lines.flatMap((line, index) =>
    NUMBER_LIMIT.test(line) || PAIRING.test(line) ? [`:${index + 1} ${line.trim()}`] : [],
  )
  for (const match of text.matchAll(GROUP_LIST)) {
    const line = text.slice(0, match.index).split("\n").length
    found.push(`:${line} ${lines[line - 1]!.trim()}`)
  }
  return found
}
